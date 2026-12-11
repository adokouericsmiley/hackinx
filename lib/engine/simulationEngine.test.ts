import { describe, expect, it } from "vitest";
import { applyEffects, createInitialState, executeCommand, tickState } from "./simulationEngine";
import { isLabComplete } from "./objectives";
import { LAB_DEFINITIONS } from "../labs";
import type { Effect, LabDefinition, TargetState } from "./types";

/** Rejoue une séquence de commandes + ticks et renvoie l'état final. */
function play(lab: LabDefinition, script: string[]): TargetState {
  let state = createInitialState(lab);
  let pending: ReturnType<typeof executeCommand>["prompt"] | undefined;
  const apply = (res: ReturnType<typeof executeCommand>) => {
    const effects = (res.effects ?? []).filter((e) => e.type !== "term") as Effect[];
    state = applyEffects(state, effects);
    pending = res.prompt;
  };
  for (const raw of script) {
    const tickMatch = raw.match(/^#tick\s+(\d+)$/);
    if (tickMatch) {
      for (let i = 0; i < Number(tickMatch[1]); i++) state = tickState(state, lab).state;
      continue;
    }
    if (pending) {
      apply(pending.handle(raw));
      continue;
    }
    apply(executeCommand(raw, state, lab));
  }
  return state;
}

describe("état initial", () => {
  it("part en ligne avec les valeurs de référence", () => {
    const lab = LAB_DEFINITIONS[0];
    const s = createInitialState(lab);
    expect(s.status).toBe("online");
    expect(s.httpCode).toBe(200);
    expect(s.flags).toEqual([]);
    expect(s.cpu).toBeLessThan(20);
  });
});

describe("applyEffects", () => {
  it("accumule découvertes et flags sans doublon", () => {
    const lab = LAB_DEFINITIONS[0];
    let s = createInitialState(lab);
    s = applyEffects(s, [
      { type: "discover", keys: ["port:10.0.0.5:80"] },
      { type: "discover", keys: ["port:10.0.0.5:80"] },
      { type: "flag", id: "x" },
      { type: "flag", id: "x" },
    ]);
    expect(s.discovered).toEqual(["port:10.0.0.5:80"]);
    expect(s.flags).toEqual(["x"]);
  });

  it("active et désactive une défense", () => {
    const lab = LAB_DEFINITIONS[0];
    let s = createInitialState(lab);
    s = applyEffects(s, [{ type: "defense", id: "rate-limit", on: true }]);
    expect(s.defenses).toContain("rate-limit");
    s = applyEffects(s, [{ type: "defense", id: "rate-limit", on: false }]);
    expect(s.defenses).not.toContain("rate-limit");
  });
});

describe("boucle de charge (DDoS)", () => {
  const lab = LAB_DEFINITIONS.find((l) => l.slug === "ddos")!;

  it("sature puis met la cible hors service, et renvoie 503", () => {
    let s = createInitialState(lab);
    s = applyEffects(s, (executeCommand("ddos --target 10.0.0.5 --rps 80000", s, lab).effects ?? []).filter((e) => e.type !== "term"));
    for (let i = 0; i < 25; i++) s = tickState(s, lab).state;
    expect(s.status).toBe("down");
    expect(s.httpCode).toBe(503);
    expect(s.cpu).toBeGreaterThan(90);
  });

  it("récupère après arrêt", () => {
    let s = createInitialState(lab);
    s = applyEffects(s, (executeCommand("ddos --target 10.0.0.5 --rps 80000", s, lab).effects ?? []).filter((e) => e.type !== "term"));
    for (let i = 0; i < 20; i++) s = tickState(s, lab).state;
    s = applyEffects(s, (executeCommand("stop", s, lab).effects ?? []).filter((e) => e.type !== "term"));
    for (let i = 0; i < 40; i++) s = tickState(s, lab).state;
    expect(s.status).toBe("online");
    expect(s.cpu).toBeLessThan(20);
  });

  it("le rate limiting absorbe l'attaque (le site reste en ligne)", () => {
    let s = createInitialState(lab);
    s = applyEffects(s, [{ type: "defense", id: "rate-limit", on: true }]);
    s = applyEffects(s, (executeCommand("ddos --target 10.0.0.5 --rps 80000", s, lab).effects ?? []).filter((e) => e.type !== "term"));
    for (let i = 0; i < 25; i++) s = tickState(s, lab).state;
    expect(s.status).toBe("online");
    expect(s.blockedRequests).toBeGreaterThan(0);
  });
});

describe("solutions des labs", () => {
  for (const lab of LAB_DEFINITIONS) {
    it(`« ${lab.slug} » : la solution valide tous les objectifs`, () => {
      const s = play(lab, lab.solution);
      const missing = lab.steps.filter((st) => !s.flags.includes(st.flag)).map((st) => st.flag);
      expect(missing, `objectifs manquants : ${missing.join(", ")}`).toEqual([]);
      expect(isLabComplete(lab, s.flags)).toBe(true);
    });
  }
});
