"use client";

import { useState } from "react";
import { BookOpen, ExternalLink, ShieldCheck, Zap, Bug } from "lucide-react";
import type { LabDefinition } from "@/lib/engine/types";

export default function Explanation({ lab }: { lab: LabDefinition }) {
  const e = lab.explanation;
  const [tab, setTab] = useState<"how" | "impact" | "fix">("how");
  const tabs = [
    { id: "how" as const, label: "Comment ça marche", icon: <Bug size={14} />, items: e.how },
    { id: "impact" as const, label: "Impact", icon: <Zap size={14} />, items: e.impact },
    { id: "fix" as const, label: "Remédiation", icon: <ShieldCheck size={14} />, items: e.remediation },
  ];
  const active = tabs.find((t) => t.id === tab)!;

  return (
    <div className="card p-6">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <BookOpen size={18} className="text-[var(--accent-2)]" /> Comprendre &amp; corriger
      </h2>

      <div className="mt-4 flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border transition-colors ${
              tab === t.id ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--accent)]/10" : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <ul className="mt-4 space-y-2 text-sm text-[var(--text)]">
        {active.items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-[var(--accent)] mt-1">▸</span>
            <span className="text-[var(--muted)]">{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap gap-4 text-sm">
        {e.references.map((r) => (
          <a
            key={r.url}
            href={r.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[var(--accent)] hover:underline"
          >
            <ExternalLink size={13} /> {r.label}
          </a>
        ))}
      </div>
    </div>
  );
}
