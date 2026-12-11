/**
 * Commandes d'accès distant SIMULÉES : `hydra` (test de mots de passe faibles sur les
 * identifiants FICTIFS déclarés par le lab), `ssh` (ouvre une session shell virtuelle) et
 * `exit`. Rien n'est réellement tenté sur un système : seuls les comptes du lab existent.
 */
import { flag } from "../commandParser";
import { findHost, isReachable, line, wordlist } from "../helpers";
import { homeOf, idLine } from "../shell";
import type { CommandSpec, Effect, Host, OutLine } from "../types";

function weakCred(host: Host, service: "ssh" | "ftp" | "http", list: string[] | null) {
  const cred = (host.creds ?? []).find((c) => c.service === service);
  if (!cred) return null;
  // Le mot de passe est « trouvé » s'il figure dans la liste (ou liste absente = pédagogique).
  if (list && !list.includes(cred.password)) return null;
  return cred;
}

export const hydra: CommandSpec = {
  name: "hydra",
  summary: "teste une liste de mots de passe contre un service (identifiants simulés)",
  usage: [
    "hydra -l <user> -P <liste> <hôte> <service>",
    "hydra -l admin -P rockyou.txt 10.0.0.5 ssh",
  ],
  valueFlags: ["l", "L", "p", "P", "s", "t"],
  example: "hydra -l admin -P rockyou.txt 10.0.0.5 ssh",
  run: ({ parsed, lab, state, origin }) => {
    const user = flag(parsed, "l");
    const listName = flag(parsed, "P");
    const service = (parsed.args.find((a) => ["ssh", "ftp", "http", "http-get"].includes(a)) ?? "ssh").replace("-get", "") as "ssh" | "ftp" | "http";
    const targetArg = parsed.args.find((a) => a !== service);
    const host = findHost(lab, targetArg);
    if (!user || !host) return { lines: [line("usage : hydra -l <user> -P <liste> <hôte> <service>", "warn")] };
    if (!isReachable(lab, state, host, origin)) return { lines: [line(`hydra: ${host.ip} injoignable`, "err")] };

    const list = wordlist(state, listName);
    const defended = state.defenses.includes("key-auth") || state.defenses.includes("fail2ban");
    const out: OutLine[] = [
      line("Hydra v9.5 (simulé) démarre…", "dim"),
      line(`[DATA] attaque sur ${service}://${host.ip}:${service === "ssh" ? 22 : 21} — compte « ${user} »`, "dim"),
    ];

    if (defended) {
      out.push(
        line("[ATTEMPT] essais multiples…", "dim"),
        line("[ERROR] trop de tentatives — connexions refusées (fail2ban / clé requise)", "err"),
        line("0 identifiant valide trouvé.", "warn"),
      );
      return { lines: out, effects: [{ type: "flag", id: "defended" }] };
    }

    const cred = weakCred(host, service, list);
    if (!cred || cred.user !== user) {
      out.push(line(`[STATUS] ${(list ?? []).length || 100} essais effectués…`, "dim"), line("0 identifiant valide trouvé pour ce compte.", "warn"));
      return { lines: out };
    }

    out.push(
      line(`[${service === "ssh" ? 22 : 21}][${service}] host: ${host.ip}   login: ${cred.user}   password: ${cred.password}`, "success"),
      line("1 identifiant valide trouvé.", "ok"),
      line(`→ Connectez-vous : ssh ${cred.user}@${host.ip}  (mot de passe : ${cred.password})`, "dim"),
    );
    return {
      lines: out,
      effects: [
        { type: "flag", id: `cracked:${host.ip}:${service}` },
        { type: "discover", keys: [`cred:${host.ip}:${cred.user}`] },
        { type: "loot", item: { id: `cred-${host.ip}`, title: `Identifiant ${service} trouvé (${host.hostname})`, kind: "secret", text: `${cred.user}:${cred.password} @ ${host.ip}` } },
      ],
    };
  },
};

export const ssh: CommandSpec = {
  name: "ssh",
  summary: "ouvre une session shell sur un hôte (identifiants simulés)",
  usage: ["ssh <user>@<hôte>", "ssh <user>@<hôte>   puis entrez le mot de passe"],
  valueFlags: ["p", "i", "o"],
  example: "ssh admin@10.0.0.5",
  run: ({ parsed, lab, state, origin }) => {
    const spec = parsed.args.find((a) => a.includes("@")) ?? parsed.args[0];
    if (!spec) return { lines: [line("usage : ssh <user>@<hôte>", "warn")] };
    const [user, target] = spec.includes("@") ? spec.split("@") : [flag(parsed, "l") ?? "root", spec];
    const host = findHost(lab, target);
    if (!host) return { lines: [line(`ssh: Could not resolve hostname ${target}`, "err")] };
    if (!isReachable(lab, state, host, origin)) return { lines: [line(`ssh: connect to host ${target} port 22: Connection timed out`, "err", 900)] };
    const cred = (host.creds ?? []).find((c) => c.service === "ssh" && c.user === user);
    if (!cred) return { lines: [line(`ssh: compte « ${user} » inconnu sur ${host.hostname}`, "err")] };

    const connect = (): ReturnType<CommandSpec["run"]> => {
      const home = homeOf(user);
      const fs = host.files ?? {};
      const effects: Effect[] = [
        { type: "shell", shell: { kind: "ssh", host: host.ip, user, cwd: home, parent: state.shell } },
        { type: "data", patch: { remoteFs: fs, remoteIps: [host.ip, ...(host.extraIps ?? [])] } },
        { type: "compromise", ip: host.ip },
        { type: "flag", id: `ssh:${host.ip}` },
      ];
      return {
        lines: [
          line(`Warning: Permanently added '${host.ip}' (ED25519) to the list of known hosts.`, "dim"),
          line(`Welcome to ${host.os} — session simulée HACKINX`, "ok"),
          line(idLine(user), "dim"),
          line(`${user}@${host.hostname.split(".")[0]}:~$ (tapez 'exit' pour revenir, 'help' pour l'aide)`, "accent"),
        ],
        effects,
      };
    };

    // Demande interactive du mot de passe.
    return {
      lines: [line(`${user}@${host.ip}'s password:`, "dim")],
      prompt: {
        label: `${user}@${host.ip}'s password: `,
        mask: true,
        handle: (input: string) => {
          if (input !== cred.password) {
            return { lines: [line("Permission denied, please try again.", "err"), line("(indice : cassez d'abord le mot de passe avec hydra)", "dim")] };
          }
          return connect();
        },
      },
    };
  },
};

export const exitCmd: CommandSpec = {
  name: "exit",
  aliases: ["logout"],
  summary: "quitte la session distante courante",
  usage: ["exit"],
  run: ({ state }) => {
    if (state.shell.kind === "local") return { lines: [line("déjà sur la machine locale.", "dim")] };
    const parent = (state.shell.kind === "ssh" || state.shell.kind === "webshell") && state.shell.parent ? state.shell.parent : { kind: "local" as const };
    return {
      lines: [line("déconnexion — retour à la machine locale (kali).", "dim")],
      effects: [{ type: "shell", shell: parent }],
    };
  },
};

export const REMOTE: CommandSpec[] = [hydra, ssh, exitCmd];
