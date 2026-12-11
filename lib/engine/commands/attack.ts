/**
 * Commandes de charge SIMULÉES. Elles ne font que basculer un indicateur d'état
 * (`state.attack`) : la montée en charge est ensuite calculée par `tickState`.
 * Aucun paquet n'est émis.
 */
import { flag } from "../commandParser";
import { fmtNum, line } from "../helpers";
import type { CommandSpec } from "../types";

function targetOk(target: string | undefined, hosts: string[]): boolean {
  return !!target && hosts.includes(target.toLowerCase());
}

export const ddos: CommandSpec = {
  name: "ddos",
  summary: "lance une surcharge simulée de la cible (démonstration)",
  usage: ["ddos --target <ip> [--rps <requêtes/s>]", "stop                       arrête la simulation"],
  valueFlags: ["target", "t", "rps"],
  example: "ddos --target 10.0.0.5 --rps 50000",
  run: ({ parsed, lab, state }) => {
    const target = flag(parsed, "target", "t") ?? parsed.args[0];
    const known = [...(lab.webHosts ?? []), ...(lab.network?.hosts.filter((h) => h.role === "web").map((h) => h.ip) ?? [])];
    if (!targetOk(target, known)) {
      return { lines: [line(`ddos: cible inconnue dans ce lab — cible attendue : ${known[0] ?? "?"}`, "err")] };
    }
    if (state.attack.kind) return { lines: [line("Une simulation est déjà en cours — tapez 'stop' d'abord.", "warn")] };
    const rps = Math.max(1000, Math.min(200000, Number(flag(parsed, "rps") ?? 50000) || 50000));
    return {
      lines: [
        line(`[*] Simulation de charge vers ${target} : ~${fmtNum(rps)} req/s`, "warn"),
        line("[*] Observez la cible et les jauges à droite.", "dim", 300),
        line("[!] Tapez 'stop' pour arrêter.", "accent", 300),
      ],
      effects: [
        { type: "attack", attack: { kind: "ddos", rps, target, startedAt: Date.now() } },
        { type: "data", patch: { lastAttack: "ddos", defTicks: 0 } },
        { type: "flag", id: "ddos:launched" },
      ],
    };
  },
};

export const stop: CommandSpec = {
  name: "stop",
  summary: "arrête la simulation de charge en cours",
  usage: ["stop"],
  run: ({ state }) => {
    if (!state.attack.kind) return { lines: [line("Aucune simulation en cours.", "dim")] };
    const secs = state.attack.startedAt ? Math.round((Date.now() - state.attack.startedAt) / 1000) : 0;
    return {
      lines: [
        line(`[*] Simulation arrêtée après ${secs} s — ${fmtNum(state.totalRequests)} requêtes simulées.`, "ok"),
        line("[*] Le serveur récupère progressivement…", "dim"),
      ],
      effects: [{ type: "attack", attack: { kind: null, rps: 0 } }],
    };
  },
};

export const ATTACK: CommandSpec[] = [ddos, stop];
