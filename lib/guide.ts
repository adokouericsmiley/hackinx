/**
 * Coach pédagogique : déduit, pour l'étape en cours, la commande à proposer
 * à l'apprenant. Logique pure (aucun accès au DOM) — testable.
 */
import type { LabDefinition, LabStep, TargetState } from "./engine/types";
import { currentStep } from "./engine/objectives";

/** Commandes utilisables telles quelles depuis un shell distant (cf. SHELL_KEEP du moteur). */
const REMOTE_OK = new Set(["nmap", "ping", "ssh", "scp", "defense", "defend", "exit", "logout", "hint", "help"]);

export type Guidance = {
  step: LabStep;
  index: number; // 0-based
  total: number;
  /** Commande à insérer dans le terminal (absente = observer / patienter). */
  command?: string;
  /** Pourquoi cette commande (affiché sous la suggestion). */
  why: string;
  /** Mot de passe à saisir quand le terminal attend une saisie masquée. */
  secret?: boolean;
};

/** Extrait une commande exécutable d'un indice rédigé (ex. « nmap -O 10.0.0.5 (ou -A …) »). */
export function extractCommand(hint: string): string | undefined {
  const first = hint.trim().split(/\s+/)[0] ?? "";
  if (!/^[a-z][a-z0-9-]*$/.test(first)) return undefined;
  // Les indices en prose commencent par un mot français capitalisé : on les ignore.
  const cut = hint.split(/\s+\((?:ou|mot de passe|vous)\b|,\s*puis\b|\s+puis\s/)[0];
  return cut.trim() || undefined;
}

/** Mot de passe mentionné dans un indice « (mot de passe : xxx) ». */
export function extractPassword(hint: string): string | undefined {
  return /mot de passe\s*:\s*([^\s)]+)/.exec(hint)?.[1];
}

function defenseId(step: LabStep): string | undefined {
  return /defense on ([\w-]+)/.exec(step.hint)?.[1];
}

/** Commande rejouée après l'activation d'une défense (tirée de la solution du lab). */
function replayAfterDefense(lab: LabDefinition, id: string): string | undefined {
  const i = lab.solution.findIndex((l) => l.trim() === `defense on ${id}`);
  if (i < 0) return undefined;
  return lab.solution.slice(i + 1).find((l) => !l.startsWith("#") && l.trim() !== "exit");
}

export function guide(lab: LabDefinition, state: TargetState, promptPending: boolean): Guidance | null {
  const step = currentStep(lab, state.flags);
  if (!step) return null;
  const index = lab.steps.indexOf(step);
  const base = { step, index, total: lab.steps.length };

  // 1) Le terminal attend un mot de passe
  if (promptPending) {
    const pwd = extractPassword(step.hint);
    return pwd
      ? { ...base, command: pwd, secret: true, why: "Le terminal attend le mot de passe : il sera masqué à l'écran." }
      : { ...base, why: "Le terminal attend une saisie : répondez à la question affichée." };
  }

  // 2) Étape de défense : activer, puis rejouer l'attaque
  if (step.defense) {
    const id = defenseId(step);
    if (id && !state.defenses.includes(id)) {
      return {
        ...base,
        command: `defense on ${id}`,
        why: "Activez la contre-mesure, puis rejouez l'attaque pour constater qu'elle échoue.",
      };
    }
    const replay = id ? replayAfterDefense(lab, id) : undefined;
    if (replay) {
      const tool = replay.split(/\s+/)[0];
      const here = "host" in state.shell ? state.shell.host : "local";
      if (step.replayFrom && here !== "local" && here !== step.replayFrom) {
        return {
          ...base,
          command: "exit",
          why: `Remontez d'un cran : l'attaque doit être rejouée depuis ${step.replayFrom}.`,
        };
      }
      if (state.shell.kind !== "local" && !REMOTE_OK.has(tool)) {
        return { ...base, command: "exit", why: "Revenez d'abord sur votre machine d'attaque pour rejouer l'attaque." };
      }
      return { ...base, command: replay, why: "La protection est active : rejouez l'attaque et observez le blocage." };
    }
    return { ...base, why: "Protection active : observez la cible, l'attaque est désormais neutralisée." };
  }

  // 3) Étape offensive classique
  const command = step.command !== undefined ? step.command || undefined : extractCommand(step.hint);
  const why = command ? step.detail : (step.observe ?? step.hint);
  return { ...base, command, why };
}
