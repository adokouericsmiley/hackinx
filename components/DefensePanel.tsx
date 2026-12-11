"use client";

import { ShieldCheck, Power } from "lucide-react";
import { useSim } from "@/lib/store";
import type { LabDefinition } from "@/lib/engine/types";

export default function DefensePanel({ lab }: { lab: LabDefinition }) {
  const active = useSim((s) => s.state?.defenses ?? []);
  const submit = useSim((s) => s.submit);
  if (!lab.defenses.length) return null;

  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <ShieldCheck size={18} className="text-[var(--accent-3)]" /> Volet défense
      </h2>
      <p className="text-sm text-[var(--muted)] mt-1">
        Activez une contre-mesure puis rejouez l&apos;attaque : elle doit désormais échouer. (Équivalent terminal :
        <code className="mono mx-1 text-[var(--accent)]">defense on &lt;id&gt;</code>)
      </p>

      <div className="mt-4 grid md:grid-cols-2 gap-4">
        {lab.defenses.map((d) => {
          const on = active.includes(d.id);
          return (
            <div key={d.id} className={`rounded-xl border p-4 ${on ? "border-[var(--accent-2)]/50 bg-[var(--accent-2)]/5" : "border-[var(--border)]"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{d.title}</span>
                <button
                  onClick={() => submit(`defense ${on ? "off" : "on"} ${d.id}`)}
                  className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border ${
                    on
                      ? "border-[var(--accent-2)] text-[var(--accent-2)] bg-[var(--accent-2)]/10"
                      : "border-[var(--border-2)] text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                  aria-pressed={on}
                >
                  <Power size={12} /> {on ? "Activée" : "Activer"}
                </button>
              </div>
              <p className="text-sm text-[var(--muted)] mt-1.5">{d.description}</p>
              <code className="mono block mt-1 text-[11px] text-[var(--muted)]">id : {d.id}</code>
              {d.snippet && (
                <pre className="mt-3 bg-black/40 border border-[var(--border)] rounded-lg p-3 text-[11px] text-[var(--text)] overflow-x-auto mono">
                  {d.snippet.code}
                </pre>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
