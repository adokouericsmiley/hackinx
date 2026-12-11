import type { CommandSpec, LabDefinition, TargetState } from "../types";
import { ATTACK } from "./attack";
import { BUILTINS } from "./builtins";
import { defense } from "./defense";
import { RECON } from "./recon";
import { jwt } from "./jwt";
import { NET } from "./net";
import { REMOTE, exitCmd } from "./remote";
import { sqlmap } from "./sqlmap";
import { WEB } from "./web";

/**
 * Registre global des commandes simulées.
 * La liste est construite à la demande (fonction) et non au chargement du module :
 * builtins.ts importe ce fichier, et un tableau construit au chargement
 * provoquerait une erreur d'import circulaire.
 */
function baseCommands(): CommandSpec[] {
  return [...BUILTINS, defense, exitCmd];
}

function toolCommands(): CommandSpec[] {
  return [...RECON, ...ATTACK, ...WEB, ...REMOTE, ...NET, jwt, sqlmap];
}

function matches(spec: CommandSpec, name: string): boolean {
  const n = name.toLowerCase();
  return spec.name === n || (spec.aliases ?? []).includes(n);
}

/** Cherche une commande : d'abord celles propres au lab, puis le registre global. */
export function getCommandSpec(name: string, lab: LabDefinition): CommandSpec | undefined {
  return (
    (lab.extraCommands ?? []).find((s) => matches(s, name)) ??
    baseCommands().find((s) => matches(s, name)) ??
    toolCommands().find((s) => matches(s, name))
  );
}

/** Utilisé par le moteur : seuls les outils déclarés par le lab sont disponibles. */
export function findCommand(name: string, lab: LabDefinition, _state: TargetState): CommandSpec | undefined {
  const extra = (lab.extraCommands ?? []).find((s) => matches(s, name));
  if (extra) return extra;
  const base = baseCommands().find((s) => matches(s, name));
  if (base) return base;
  const wanted = new Set(lab.commands.map((c) => c.toLowerCase()));
  return toolCommands().find((s) => matches(s, name) && (wanted.has(s.name) || (s.aliases ?? []).some((a) => wanted.has(a))));
}

/** Commandes affichées par `help` et proposées à l'autocomplétion pour ce lab. */
export function listLabCommands(lab: LabDefinition, _state: TargetState): CommandSpec[] {
  const wanted = new Set(lab.commands.map((c) => c.toLowerCase()));
  const tools = [...(lab.extraCommands ?? []), ...toolCommands()].filter(
    (s) => wanted.has(s.name) || (s.aliases ?? []).some((a) => wanted.has(a)),
  );
  const seen = new Set<string>();
  return [...baseCommands(), ...tools].filter((s) => (seen.has(s.name) ? false : (seen.add(s.name), true)));
}
