"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, Crosshair, ListChecks, Target, Wrench } from "lucide-react";
import { useSim } from "@/lib/store";
import { currentStep } from "@/lib/engine/objectives";
import type { LabDefinition } from "@/lib/engine/types";

/** Colonne latérale : contexte de la mission + feuille de route des étapes. */
export default function LabBriefing({ lab }: { lab: LabDefinition }) {
  const [ctxOpen, setCtxOpen] = useState(true);
  const flags = useSim((s) => s.state?.flags ?? []);
  const current = currentStep(lab, flags);

  return (
    <aside className="space-y-4">
      <div className="panel p-4 space-y-3 text-sm">
        <div className="flex items-center gap-2">
          <Crosshair size={15} className="text-[var(--accent)]" />
          <span className="font-semibold">Mission</span>
        </div>
        <p className="leading-relaxed">{lab.briefing.mission}</p>

        <button
          onClick={() => setCtxOpen((o) => !o)}
          aria-expanded={ctxOpen}
          className="w-full flex items-center gap-1.5 text-xs text-[var(--muted)] hover:text-[var(--text)]"
        >
          <BookOpen size={12} /> Contexte
          <ChevronDown size={13} className={`ml-auto transition-transform ${ctxOpen ? "rotate-180" : ""}`} />
        </button>
        {ctxOpen && <p className="text-xs text-[var(--muted)] leading-relaxed">{lab.briefing.context}</p>}

        <Info icon={<Target size={12} />} label="Cible" value={lab.briefing.target} />
        <Info icon={<Wrench size={12} />} label="Outils" value={lab.briefing.tools.join(", ")} mono />
      </div>

      <div className="panel p-4">
        <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-[var(--muted)] mb-3">
          <ListChecks size={13} /> Feuille de route
        </div>
        <ol className="relative space-y-0">
          {lab.steps.map((s, i) => {
            const ok = flags.includes(s.flag);
            const active = current?.flag === s.flag;
            const last = i === lab.steps.length - 1;
            return (
              <li key={s.flag} className="relative flex gap-3 pb-3">
                {!last && (
                  <span
                    className={`absolute left-[9px] top-5 bottom-0 w-px ${ok ? "bg-[var(--accent-2)]/50" : "bg-[var(--border-2)]"}`}
                  />
                )}
                <span
                  className={`relative z-10 mt-0.5 w-[19px] h-[19px] rounded-full flex items-center justify-center text-[10px] shrink-0 border ${
                    ok
                      ? "bg-[var(--accent-2)]/20 border-[var(--accent-2)] text-[var(--accent-2)]"
                      : active
                        ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/15 ring-4 ring-[var(--accent)]/10"
                        : "border-[var(--border-2)] text-[var(--muted)] bg-[var(--panel)]"
                  }`}
                >
                  {ok ? "✓" : i + 1}
                </span>
                <span className="min-w-0">
                  <span
                    className={`text-[13px] ${
                      ok
                        ? "text-[var(--accent-2)]"
                        : active
                          ? "text-[var(--text)] font-semibold"
                          : "text-[var(--muted)]"
                    }`}
                  >
                    {s.title}
                  </span>
                  {s.defense && (
                    <span className="ml-1.5 text-[10px] text-[var(--accent-3)] border border-[var(--accent-3)]/40 rounded px-1">
                      défense
                    </span>
                  )}
                  {active && <span className="block text-xs text-[var(--muted)] mt-0.5">{s.detail}</span>}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="panel p-4 text-xs text-[var(--muted)] space-y-1.5">
        <div className="uppercase tracking-wider mb-1">Raccourcis</div>
        <Kbd k="Tab" t="compléter une commande" />
        <Kbd k="↑ ↓" t="historique" />
        <Kbd k="Ctrl+L" t="effacer l'écran" />
        <Kbd k="hint" t="indice dans le terminal" />
      </div>
    </aside>
  );
}

function Kbd({ k, t }: { k: string; t: string }) {
  return (
    <div className="flex items-center gap-2">
      <kbd className="mono text-[10px] px-1.5 py-0.5 rounded border border-[var(--border-2)] bg-[var(--panel-2)] text-[var(--text)] min-w-[46px] text-center">
        {k}
      </kbd>
      <span>{t}</span>
    </div>
  );
}

function Info({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-[var(--border)] px-3 py-2">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">
        {icon} {label}
      </div>
      <div className={`mt-0.5 text-[var(--text)] break-words ${mono ? "mono text-[11px]" : "text-xs"}`}>{value}</div>
    </div>
  );
}
