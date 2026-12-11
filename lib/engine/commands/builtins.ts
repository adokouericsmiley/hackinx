import { currentStep } from "../objectives";
import { attackerIp, line } from "../helpers";
import type { CommandSpec, OutLine } from "../types";
import { getCommandSpec, listLabCommands } from "./index";

export const BUILTIN_NAMES = ["help", "hint", "objectifs", "status", "clear", "reset", "ls", "cat", "echo", "whoami", "ip", "defense"];

export const help: CommandSpec = {
  name: "help",
  aliases: ["man", "aide"],
  summary: "liste les commandes, ou détaille une commande (help nmap)",
  usage: ["help", "help <commande>"],
  run: ({ parsed, lab, state }) => {
    const target = parsed.args[0];
    if (target) {
      const spec = getCommandSpec(target, lab);
      if (!spec) return { lines: [line(`help: aucune aide pour '${target}'`, "err")] };
      return {
        lines: [
          line(`${spec.name} — ${spec.summary}`, "accent"),
          line(""),
          line("Usage :", "dim"),
          ...spec.usage.map((u) => line(`  ${u}`)),
          ...(spec.example ? [line(""), line("Exemple :", "dim"), line(`  ${spec.example}`, "ok")] : []),
        ],
      };
    }
    const specs = listLabCommands(lab, state);
    const width = Math.max(...specs.map((s) => s.name.length)) + 3;
    const out: OutLine[] = [line("Commandes de base :", "accent")];
    const base = specs.filter((s) => BUILTIN_NAMES.includes(s.name));
    const tools = specs.filter((s) => !BUILTIN_NAMES.includes(s.name));
    base.forEach((s) => out.push(line(`  ${s.name.padEnd(width)}${s.summary}`)));
    if (tools.length) {
      out.push(line(""), line(state.shell.kind === "local" ? "Outils de ce lab :" : "Commandes de cette session :", "accent"));
      tools.forEach((s) => out.push(line(`  ${s.name.padEnd(width)}${s.summary}`)));
    }
    out.push(line(""), line("Astuces : Tab = autocomplétion · ↑/↓ = historique · Ctrl+C = interrompre · Ctrl+L = effacer", "dim"));
    return { lines: out };
  },
};

export const hint: CommandSpec = {
  name: "hint",
  aliases: ["indice"],
  summary: "affiche un indice pour l'objectif en cours",
  usage: ["hint"],
  run: ({ lab, state }) => {
    const step = currentStep(lab, state.flags);
    if (!step) return { lines: [line("Tous les objectifs sont validés. Bravo ! Consultez l'onglet « Comprendre ».", "success")] };
    const idx = lab.steps.indexOf(step) + 1;
    return {
      lines: [
        line(`Objectif ${idx}/${lab.steps.length} — ${step.title}`, "accent"),
        line(`💡 ${step.hint}`, "warn"),
      ],
    };
  },
};

export const objectives: CommandSpec = {
  name: "objectifs",
  aliases: ["objectives", "todo"],
  summary: "affiche la liste des objectifs et leur état",
  usage: ["objectifs"],
  run: ({ lab, state }) => ({
    lines: lab.steps.map((s, i) => {
      const done = state.flags.includes(s.flag);
      return line(`  [${done ? "x" : " "}] ${i + 1}. ${s.title}${s.defense ? " (défense)" : ""}`, done ? "ok" : "out");
    }),
  }),
};

export const status: CommandSpec = {
  name: "status",
  summary: "état courant de la cible (charge, code HTTP…)",
  usage: ["status"],
  run: ({ state }) => {
    const label: Record<string, string> = {
      online: "en ligne",
      degraded: "dégradée",
      down: "HORS SERVICE",
      defaced: "défigurée",
      breached: "compromise",
    };
    return {
      lines: [
        line(`cible       : ${label[state.status]}`, state.status === "down" || state.status === "breached" ? "err" : "ok"),
        line(`HTTP        : ${state.httpCode}`),
        line(`CPU / RAM   : ${Math.round(state.cpu)} % / ${Math.round(state.ram)} %`),
        line(`trafic      : ${state.requestsPerSec.toLocaleString("fr-FR")} req/s — latence ${state.latencyMs.toLocaleString("fr-FR")} ms`),
        line(`connexions  : ${state.connections}`),
        line(`compromis   : ${state.compromised.length ? state.compromised.join(", ") : "aucun hôte"}`),
        line(`protections : ${state.defenses.length ? state.defenses.join(", ") : "aucune"}`, "dim"),
      ],
    };
  },
};

export const clear: CommandSpec = {
  name: "clear",
  aliases: ["cls"],
  summary: "efface l'écran du terminal",
  usage: ["clear"],
  run: () => ({ lines: [], clear: true }),
};

export const reset: CommandSpec = {
  name: "reset",
  summary: "réinitialise complètement le lab",
  usage: ["reset"],
  run: () => ({ lines: [], reset: true }),
};

export const ls: CommandSpec = {
  name: "ls",
  aliases: ["dir", "ll"],
  summary: "liste les fichiers de votre répertoire",
  usage: ["ls [-la]"],
  run: ({ state, parsed }) => {
    const names = Object.keys(state.files).sort();
    if (parsed.flags.l || parsed.flags.la || parsed.flags.al) {
      return {
        lines: [
          line(`total ${names.length * 4}`),
          ...names.map((n) => line(`-rw-r--r-- 1 kali kali ${String(state.files[n].length).padStart(6)} déc. 11 09:12 ${n}`)),
        ],
      };
    }
    return { lines: [line(names.join("  "))] };
  },
};

export const cat: CommandSpec = {
  name: "cat",
  aliases: ["more", "less"],
  summary: "affiche le contenu d'un fichier local",
  usage: ["cat <fichier>"],
  run: ({ parsed, state }) => {
    const name = parsed.args[0];
    if (!name) return { lines: [line("cat: opérande manquant", "err")] };
    const key = name.replace(/^~\//, "").replace(/^\.\//, "");
    const content = state.files[key];
    if (content === undefined) return { lines: [line(`cat: ${name}: Aucun fichier ou dossier de ce type`, "err")] };
    return {
      lines: content.split("\n").map((l) => line(l)),
      effects: [{ type: "flag", id: `read:${key}` }],
    };
  },
};

export const echo: CommandSpec = {
  name: "echo",
  summary: "affiche un texte, ou l'écrit dans un fichier (echo x > f)",
  usage: ["echo <texte>", "echo <texte> > <fichier>"],
  run: ({ parsed }) => {
    const text = parsed.tokens.join(" ");
    if (parsed.redirect) {
      if (parsed.redirect === "/proc/sys/net/ipv4/ip_forward") {
        const on = text.trim() === "1";
        return {
          lines: on ? [] : [line("Routage IP désactivé.", "dim")],
          effects: [{ type: "data", patch: { ipForward: on } }, ...(on ? [{ type: "flag" as const, id: "mitm:forward" }] : [])],
        };
      }
      return { lines: [], effects: [{ type: "file", name: parsed.redirect.replace(/^~\//, ""), content: text }] };
    }
    return { lines: [line(text)] };
  },
};

export const whoami: CommandSpec = {
  name: "whoami",
  aliases: ["id"],
  summary: "affiche l'utilisateur courant",
  usage: ["whoami", "id"],
  run: ({ parsed }) => ({
    lines: [line(parsed.cmd === "id" ? "uid=1000(kali) gid=1000(kali) groups=1000(kali),27(sudo)" : "kali")],
  }),
};

export const ip: CommandSpec = {
  name: "ip",
  aliases: ["ifconfig"],
  summary: "affiche les interfaces réseau de votre machine",
  usage: ["ip a", "ifconfig"],
  run: ({ lab }) => {
    const me = attackerIp(lab);
    return {
      lines: [
        line("1: lo: <LOOPBACK,UP> mtu 65536"),
        line("    inet 127.0.0.1/8 scope host lo", "dim"),
        line("2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500"),
        line("    link/ether 02:42:0a:00:00:42 brd ff:ff:ff:ff:ff:ff", "dim"),
        line(`    inet ${me}/24 brd 10.0.0.255 scope global eth0`, "ok"),
      ],
    };
  },
};

export const BUILTINS: CommandSpec[] = [help, hint, objectives, status, clear, reset, ls, cat, echo, whoami, ip];
