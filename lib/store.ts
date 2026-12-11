"use client";

import { create } from "zustand";
import {
  applyEffects,
  createInitialState,
  executeCommand,
  nextId,
  newlyCompleted,
  tickState,
} from "./engine/simulationEngine";
import type { CommandResult, LabDefinition, LogLine, OutLine, TargetState } from "./engine/types";

/* ------------------------------------------------------------------ */
/* Progression (localStorage)                                          */
/* ------------------------------------------------------------------ */

const PROGRESS_KEY = "hackinx:progress:v1";

export type Progress = {
  labsDone: string[];
  quizzesDone: Record<string, number>; // slug -> meilleur score (%)
};

export function loadProgress(): Progress {
  if (typeof window === "undefined") return { labsDone: [], quizzesDone: {} };
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { labsDone: [], quizzesDone: {} };
    const p = JSON.parse(raw) as Progress;
    return { labsDone: p.labsDone ?? [], quizzesDone: p.quizzesDone ?? {} };
  } catch {
    return { labsDone: [], quizzesDone: {} };
  }
}

function saveProgress(p: Progress) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* quota / mode privé : on ignore */
  }
}

export function markLabDone(slug: string) {
  const p = loadProgress();
  if (!p.labsDone.includes(slug)) {
    p.labsDone.push(slug);
    saveProgress(p);
  }
}

export function markQuizDone(slug: string, pct: number) {
  const p = loadProgress();
  p.quizzesDone[slug] = Math.max(p.quizzesDone[slug] ?? 0, pct);
  saveProgress(p);
}

/* ------------------------------------------------------------------ */
/* Store de simulation                                                 */
/* ------------------------------------------------------------------ */

type PendingPrompt = { label: string; mask?: boolean; handle: (input: string) => CommandResult };

type SimStore = {
  lab: LabDefinition | null;
  state: TargetState | null;
  logs: LogLine[];
  history: string[];
  busy: boolean;
  prompt: PendingPrompt | null;
  justCompleted: string[]; // titres d'étapes tout juste validées (pour un toast)
  /** Commande pré-remplie par le coach dans le terminal (l'apprenant valide avec Entrée). */
  draft: { text: string; nonce: number } | null;

  init: (lab: LabDefinition) => void;
  append: (line: OutLine) => void;
  appendMany: (lines: OutLine[]) => void;
  pushHistory: (cmd: string) => void;
  submit: (raw: string) => void;
  tick: () => void;
  reset: () => void;
  clearCompleted: () => void;
  setDraft: (text: string) => void;
};

function toLog(l: OutLine): LogLine {
  return { id: nextId(), text: l.text, kind: l.kind ?? "out" };
}

export const useSim = create<SimStore>((set, get) => ({
  lab: null,
  state: null,
  logs: [],
  history: [],
  busy: false,
  prompt: null,
  justCompleted: [],
  draft: null,

  init: (lab) => {
    const state = createInitialState(lab);
    const motd: LogLine[] = (lab.motd ?? [`HACKINX — lab « ${lab.title} ». Tapez 'help' pour commencer.`]).map((t) => ({
      id: nextId(),
      text: t,
      kind: "sys",
    }));
    set({ lab, state, logs: motd, history: [], busy: false, prompt: null, justCompleted: [], draft: null });
  },

  append: (l) => set((s) => ({ logs: [...s.logs, toLog(l)] })),
  appendMany: (ls) => set((s) => ({ logs: [...s.logs, ...ls.map(toLog)] })),
  pushHistory: (cmd) => set((s) => (s.history.at(-1) === cmd ? s : { history: [...s.history, cmd] })),

  submit: (raw) => {
    const { lab, state, prompt } = get();
    if (!lab || !state) return;
    const trimmed = raw.replace(/\s+$/, "");

    // Saisie interactive en attente (ex. mot de passe)
    if (prompt) {
      get().append({ text: `${prompt.label}${prompt.mask ? "" : trimmed}`, kind: "in" });
      set({ prompt: null });
      const res = prompt.handle(trimmed);
      applyResult(res);
      return;
    }

    if (!trimmed.trim()) return;
    get().append({ text: `$ ${trimmed}`, kind: "in" });
    get().pushHistory(trimmed);

    const res = executeCommand(trimmed, state, lab);
    applyResult(res);
  },

  tick: () => {
    const { lab, state } = get();
    if (!lab || !state) return;
    const { state: next, effects } = tickState(state, lab);
    const termLines = effects.flatMap((e) => (e.type === "term" ? e.lines : []));
    const completed = newlyCompleted(lab, state.flags, next.flags);
    set((s) => ({
      state: next,
      logs: termLines.length ? [...s.logs, ...termLines.map(toLog)] : s.logs,
      justCompleted: completed.length ? [...s.justCompleted, ...completed.map((c) => c.title)] : s.justCompleted,
    }));
  },

  reset: () => {
    const lab = get().lab;
    if (lab) get().init(lab);
  },

  clearCompleted: () => set({ justCompleted: [] }),
  setDraft: (text) => set({ draft: { text, nonce: Date.now() } }),
}));

/** Applique le résultat d'une commande : effets, lignes (avec effet « machine à écrire »), clear/reset/prompt. */
function applyResult(res: CommandResult) {
  const { lab, state } = useSim.getState();
  if (!lab || !state) return;

  if (res.reset) {
    useSim.getState().reset();
    return;
  }
  if (res.clear) {
    useSim.setState({ logs: [] });
  }

  // Effets d'état (hors lignes terminal)
  const effects = (res.effects ?? []).filter((e) => e.type !== "term");
  const termFromEffects = (res.effects ?? []).flatMap((e) => (e.type === "term" ? e.lines : []));
  if (effects.length) {
    const before = state.flags;
    const next = applyEffects(state, effects);
    const completed = newlyCompleted(lab, before, next.flags);
    useSim.setState((s) => ({
      state: next,
      justCompleted: completed.length ? [...s.justCompleted, ...completed.map((c) => c.title)] : s.justCompleted,
    }));
  }

  const lines = [...res.lines, ...termFromEffects];
  streamLines(lines, () => {
    if (res.prompt) useSim.setState({ prompt: res.prompt });
  });
}

/** Affiche les lignes une à une en respectant leurs délais (effet terminal). */
function streamLines(lines: OutLine[], done: () => void) {
  if (!lines.length) {
    useSim.setState({ busy: false });
    done();
    return;
  }
  useSim.setState({ busy: true });
  let i = 0;
  const step = () => {
    if (i >= lines.length) {
      useSim.setState({ busy: false });
      done();
      return;
    }
    const l = lines[i++];
    useSim.getState().append(l);
    const d = Math.min(l.delay ?? 0, 900);
    if (d > 0) setTimeout(step, d);
    else step();
  };
  step();
}
