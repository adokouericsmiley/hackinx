import { describe, expect, it } from "vitest";
import { applyEffects, createInitialState, executeCommand, tickState } from "./engine/simulationEngine";
import { isLabComplete } from "./engine/objectives";
import { LAB_DEFINITIONS } from "./labs";
import { extractCommand, extractPassword, guide } from "./guide";
import type { CommandResult, Effect, LabDefinition, TargetState } from "./engine/types";

/** Suit uniquement les suggestions du coach ; patiente (ticks) quand il n'y a rien à taper. */
export function followCoach(lab: LabDefinition, maxIter = 400): TargetState {
  let state = createInitialState(lab);
  let pending: CommandResult["prompt"] | undefined;
  for (let i = 0; i < maxIter && !isLabComplete(lab, state.flags); i++) {
    const g = guide(lab, state, !!pending);
    const res = g?.command ? (pending ? pending.handle(g.command) : executeCommand(g.command, state, lab)) : null;
    if (res) {
      state = applyEffects(state, (res.effects ?? []).filter((e) => e.type !== "term") as Effect[]);
      pending = res.prompt;
    }
    state = tickState(state, lab).state;
  }
  return state;
}

describe("coach", () => {
  it("extrait la commande d'un indice rédigé", () => {
    expect(extractCommand("nmap -O 10.0.0.5 (ou -A pour tout faire)")).toBe("nmap -O 10.0.0.5");
    expect(extractCommand("defense on dai, puis relancez arpspoof.")).toBe("defense on dai");
    expect(extractCommand("Essayez id=1001.")).toBeUndefined();
    expect(extractPassword("ssh admin@10.0.0.5 (mot de passe : soleil)")).toBe("soleil");
  });

  for (const lab of LAB_DEFINITIONS) {
    it(`mène le lab « ${lab.slug} » jusqu'au bout`, () => {
      expect(isLabComplete(lab, followCoach(lab).flags)).toBe(true);
    });
  }
});
