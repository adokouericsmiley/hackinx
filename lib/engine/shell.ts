/**
 * Mini-shell SIMULÉ utilisé pour les sessions distantes (ssh, webshell, injection de
 * commande, session Metasploit). Il interprète une poignée de commandes Unix sur un
 * système de fichiers VIRTUEL (un simple dictionnaire chemin → contenu).
 *
 * Rien n'est exécuté : toutes les sorties sont calculées à partir des données du lab.
 */

export type VFS = Record<string, string>;

export type ShellEnv = {
  fs: VFS;
  user: string;
  host: string;
  cwd: string;
  /** Adresses IP de la machine (affichées par `ip a`). */
  ips?: string[];
  os?: string;
};

export type ShellOutput = {
  out: string[];
  /** Chemins de fichiers lus avec succès (pour valider des objectifs). */
  read: string[];
  /** Nouveau répertoire courant éventuel (cd). */
  cwd?: string;
  /** Les commandes exécutées (ex. "id", "whoami"). */
  ran: string[];
  /** Connexion sortante détectée (reverse shell pédagogique) : ip + port. */
  reverse?: { ip: string; port: number };
};

const uidOf = (user: string) =>
  user === "root" ? 0 : user === "www-data" ? 33 : user === "ftp" ? 107 : 1000 + (user.length % 7);

export function idLine(user: string): string {
  const uid = uidOf(user);
  const groups = uid === 0 ? "0(root)" : uid === 33 ? "33(www-data)" : `${uid}(${user}),27(sudo)`;
  return `uid=${uid}(${user}) gid=${uid}(${user}) groups=${groups}`;
}

export function homeOf(user: string): string {
  return user === "root" ? "/root" : user === "www-data" ? "/var/www/html" : `/home/${user}`;
}

/** Normalise un chemin (gère `.`, `..`, `~`, chemins relatifs). */
export function resolvePath(cwd: string, p: string, user = "user"): string {
  let path = p.trim();
  if (path.startsWith("~")) path = homeOf(user) + path.slice(1);
  const base = path.startsWith("/") ? [] : cwd.split("/").filter(Boolean);
  for (const seg of path.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") base.pop();
    else base.push(seg);
  }
  return "/" + base.join("/");
}

/** Enfants directs d'un répertoire (les sous-répertoires se terminent par « / »). */
export function listDir(fs: VFS, dir: string): string[] | null {
  const prefix = dir === "/" ? "/" : dir.replace(/\/$/, "") + "/";
  const names = new Set<string>();
  let exists = dir === "/";
  for (const path of Object.keys(fs)) {
    if (path === dir) return null; // c'est un fichier
    if (!path.startsWith(prefix)) continue;
    exists = true;
    const rest = path.slice(prefix.length);
    const [first, ...more] = rest.split("/");
    if (first) names.add(more.length ? first + "/" : first);
  }
  return exists ? Array.from(names).sort() : null;
}

function isProtected(path: string, user: string): boolean {
  if (user === "root") return false;
  if (path === "/etc/shadow" || path.startsWith("/root/")) return true;
  const m = path.match(/^\/home\/([^/]+)\//);
  return !!m && m[1] !== user && user !== "root";
}

function splitChain(line: string): string[] {
  return line
    .split(/\s*(?:;|&&|\|\||\n)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const REVERSE_RE = /(?:\/dev\/tcp\/(\d{1,3}(?:\.\d{1,3}){3})\/(\d+))|(?:\b(?:nc|ncat|netcat)\b[^\n]*?\b(\d{1,3}(?:\.\d{1,3}){3})\s+(\d+))/;

/** Exécute une ligne (avec `;`, `&&`, `|| ` et un `| grep` / `| head` minimal). */
export function runShell(line: string, env: ShellEnv): ShellOutput {
  const result: ShellOutput = { out: [], read: [], ran: [] };
  let cwd = env.cwd;

  const rev = line.match(REVERSE_RE);
  if (rev) {
    const ip = rev[1] ?? rev[3];
    const port = Number(rev[2] ?? rev[4]);
    result.reverse = { ip, port };
    result.ran.push("reverse-shell");
    return result;
  }

  for (const segment of splitChain(line)) {
    const [left, ...pipes] = segment.split(/\s*\|\s*/);
    const out = runOne(left, { ...env, cwd }, result);
    if (out.cwd) cwd = out.cwd;
    let text = out.lines;
    for (const p of pipes) {
      const [cmd, ...args] = p.trim().split(/\s+/);
      if (cmd === "grep" && args.length) {
        const pat = args.filter((a) => !a.startsWith("-")).join(" ").replace(/^["']|["']$/g, "");
        const insensitive = args.includes("-i");
        text = text.filter((l) => (insensitive ? l.toLowerCase().includes(pat.toLowerCase()) : l.includes(pat)));
      } else if (cmd === "head") {
        const n = args.find((a) => /^-?\d+$/.test(a))?.replace("-", "");
        text = text.slice(0, Number(n ?? 10));
      } else if (cmd === "wc") {
        text = [String(text.length)];
      }
    }
    result.out.push(...text);
  }
  if (cwd !== env.cwd) result.cwd = cwd;
  return result;
}

function runOne(raw: string, env: ShellEnv, acc: ShellOutput): { lines: string[]; cwd?: string } {
  const parts = raw.trim().split(/\s+/);
  const [cmd = "", ...args] = parts;
  const plain = args.filter((a) => !a.startsWith("-"));
  acc.ran.push(cmd);
  switch (cmd) {
    case "":
      return { lines: [] };
    case "id":
      return { lines: [idLine(env.user)] };
    case "whoami":
      return { lines: [env.user] };
    case "hostname":
      return { lines: [env.host] };
    case "pwd":
      return { lines: [env.cwd] };
    case "uname":
      return {
        lines: [
          args.includes("-a")
            ? `Linux ${env.host} 5.15.0-91-generic #101-Ubuntu SMP x86_64 GNU/Linux`
            : "Linux",
        ],
      };
    case "echo":
      return { lines: [args.join(" ").replace(/^["']|["']$/g, "")] };
    case "cd": {
      const target = resolvePath(env.cwd, plain[0] ?? "~", env.user);
      if (listDir(env.fs, target) === null) return { lines: [`bash: cd: ${plain[0]}: Aucun fichier ou dossier de ce type`] };
      return { lines: [], cwd: target };
    }
    case "ls":
    case "dir": {
      const target = resolvePath(env.cwd, plain[0] ?? ".", env.user);
      const entries = listDir(env.fs, target);
      if (entries === null) {
        if (env.fs[target] !== undefined) return { lines: [plain[0]] };
        return { lines: [`ls: impossible d'accéder à '${plain[0]}': Aucun fichier ou dossier de ce type`] };
      }
      const long = args.some((a) => a.startsWith("-") && a.includes("l"));
      if (!long) return { lines: [entries.join("  ")] };
      return {
        lines: [
          `total ${entries.length * 4}`,
          ...entries.map((e) => {
            const isDir = e.endsWith("/");
            const full = resolvePath(target, e);
            const size = isDir ? 4096 : (env.fs[full] ?? "").length;
            const owner = full.startsWith("/root") ? "root" : full.startsWith("/home/") ? full.split("/")[2] : env.user === "root" ? "root" : "www-data";
            return `${isDir ? "drwxr-xr-x" : "-rw-r--r--"} 1 ${owner.padEnd(8)} ${owner.padEnd(8)} ${String(size).padStart(5)} déc. 11 08:41 ${e.replace(/\/$/, "")}`;
          }),
        ],
      };
    }
    case "cat":
    case "more":
    case "less":
    case "head":
    case "tail": {
      if (!plain.length) return { lines: [] };
      const lines: string[] = [];
      for (const p of plain) {
        const path = resolvePath(env.cwd, p, env.user);
        const content = env.fs[path];
        if (content === undefined) {
          lines.push(listDir(env.fs, path) ? `${cmd}: ${p}: est un dossier` : `${cmd}: ${p}: Aucun fichier ou dossier de ce type`);
        } else if (isProtected(path, env.user)) {
          lines.push(`${cmd}: ${p}: Permission non accordée`);
        } else {
          acc.read.push(path);
          lines.push(...content.split("\n"));
        }
      }
      return { lines };
    }
    case "ip":
    case "ifconfig": {
      const ips = env.ips ?? [];
      const lines = ["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536", "    inet 127.0.0.1/8 scope host lo"];
      ips.forEach((ip, i) => {
        lines.push(`${i + 2}: eth${i}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500`);
        lines.push(`    inet ${ip}/24 brd ${ip.split(".").slice(0, 3).join(".")}.255 scope global eth${i}`);
      });
      return { lines };
    }
    case "ps":
      return {
        lines: [
          "USER         PID %CPU %MEM COMMAND",
          "root           1  0.0  0.1 /sbin/init",
          "root         612  0.0  0.3 /usr/sbin/sshd -D",
          "www-data     988  0.1  1.2 nginx: worker process",
          "mysql       1042  0.4  6.8 /usr/sbin/mysqld",
          `${env.user.padEnd(12)} 2210  0.0  0.1 -bash`,
        ],
      };
    case "sudo":
      if (args[0] === "-l")
        return { lines: [`Désolé, l'utilisateur ${env.user} ne peut pas utiliser sudo sur ${env.host}.`] };
      return { lines: [`[sudo] Mot de passe de ${env.user} : `, "Désolé, essayez de nouveau."] };
    case "history":
      return { lines: (env.fs[`${homeOf(env.user)}/.bash_history`] ?? "").split("\n").map((l, i) => `  ${i + 1}  ${l}`) };
    case "env":
      return { lines: [`USER=${env.user}`, `HOME=${homeOf(env.user)}`, "SHELL=/bin/bash", `PWD=${env.cwd}`] };
    case "find": {
      const name = args[args.indexOf("-name") + 1]?.replace(/["'*]/g, "");
      const base = resolvePath(env.cwd, plain[0] ?? ".", env.user);
      const prefix = base === "/" ? "/" : base + "/";
      return {
        lines: Object.keys(env.fs)
          .filter((p) => p.startsWith(prefix) && (!name || p.split("/").pop()!.includes(name)))
          .sort(),
      };
    }
    default:
      return { lines: [`sh: 1: ${cmd}: not found`] };
  }
}
