"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSim } from "@/lib/store";
import { listLabCommands } from "@/lib/engine/commands";
import type { LineKind } from "@/lib/engine/types";

const COLORS: Record<LineKind, string> = {
  in: "text-[var(--accent)]",
  out: "text-[var(--text)]",
  ok: "text-[var(--accent-2)]",
  success: "text-[var(--accent-2)] font-semibold",
  warn: "text-amber-300",
  err: "text-[var(--danger)]",
  sys: "text-[var(--muted)]",
  dim: "text-[var(--muted)]",
  accent: "text-[var(--accent)]",
};

export default function Terminal() {
  const lab = useSim((s) => s.lab);
  const state = useSim((s) => s.state);
  const logs = useSim((s) => s.logs);
  const history = useSim((s) => s.history);
  const busy = useSim((s) => s.busy);
  const prompt = useSim((s) => s.prompt);
  const submit = useSim((s) => s.submit);
  const draft = useSim((s) => s.draft);

  const [value, setValue] = useState("");
  const [histIndex, setHistIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const commandNames = useMemo(() => {
    if (!lab || !state) return [];
    return listLabCommands(lab, state).map((c) => c.name);
  }, [lab, state]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [logs]);

  // Le coach pré-remplit la ligne : l'apprenant relit puis valide lui-même avec Entrée.
  useEffect(() => {
    if (!draft) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation avec une action externe (bouton du coach)
    setValue(draft.text);
    setHistIndex(null);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }, [draft]);

  // Refocus automatique quand la sortie est terminée (saisie fluide au clavier).
  useEffect(() => {
    if (!busy) inputRef.current?.focus({ preventScroll: true });
  }, [busy]);

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      submit(value);
      setValue("");
      setHistIndex(null);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!history.length) return;
      const i = histIndex === null ? history.length - 1 : Math.max(0, histIndex - 1);
      setHistIndex(i);
      setValue(history[i]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIndex === null) return;
      const i = histIndex + 1;
      if (i >= history.length) {
        setHistIndex(null);
        setValue("");
      } else {
        setHistIndex(i);
        setValue(history[i]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      autocomplete();
    } else if (e.ctrlKey && (e.key === "l" || e.key === "L")) {
      e.preventDefault();
      submit("clear");
    } else if (e.ctrlKey && (e.key === "c" || e.key === "C")) {
      e.preventDefault();
      useSim.getState().append({ text: `$ ${value}^C`, kind: "dim" });
      setValue("");
      setHistIndex(null);
    }
  }

  function autocomplete() {
    const words = value.split(/\s+/);
    if (words.length <= 1) {
      const matches = commandNames.filter((c) => c.startsWith(value.trim()));
      if (matches.length === 1) setValue(matches[0] + " ");
      else if (matches.length > 1) {
        useSim.getState().append({ text: matches.join("  "), kind: "dim" });
      }
    }
  }

  const promptLabel = prompt ? prompt.label : "$";

  return (
    <div
      className="panel h-full flex flex-col overflow-hidden"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="titlebar">
        <span className="dot bg-red-500/70" />
        <span className="dot bg-amber-400/70" />
        <span className="dot bg-green-500/70" />
        <span className="ml-2 mono text-xs text-[var(--muted)]">
          attacker@kali: ~{state?.shell.kind === "ssh" ? ` (ssh ${state.shell.user}@${state.shell.host})` : ""}
        </span>
        <span className="ml-auto text-[10px] uppercase tracking-wider text-[var(--muted)]">terminal</span>
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 mono text-[12.5px] leading-[1.6]">
        {logs.map((l) => (
          <div key={l.id} className={`${COLORS[l.kind] ?? "text-[var(--text)]"} whitespace-pre-wrap break-words`}>
            {l.text || " "}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="flex items-center gap-2 px-3.5 py-2.5 border-t border-[var(--border)] mono text-[12.5px] bg-[var(--panel-2)]">
        <span className="text-[var(--accent)] shrink-0">{promptLabel}</span>
        <input
          ref={inputRef}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          type={prompt?.mask ? "password" : "text"}
          disabled={busy}
          placeholder={busy ? "…" : "tapez une commande (help, hint, objectifs)"}
          className="flex-1 bg-transparent outline-none text-[var(--text)] placeholder:text-[var(--muted)]/60 disabled:opacity-50"
          spellCheck={false}
          autoComplete="off"
          aria-label="Terminal de commande"
        />
      </div>
    </div>
  );
}
