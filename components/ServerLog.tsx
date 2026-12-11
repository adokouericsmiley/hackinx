"use client";

import { useEffect, useRef } from "react";
import { ScrollText } from "lucide-react";
import { useSim } from "@/lib/store";
import type { Tone } from "@/lib/engine/types";

const TONE: Record<Tone, string> = {
  info: "text-[var(--text)]",
  success: "text-[var(--accent-2)]",
  warning: "text-amber-300",
  danger: "text-[var(--danger)]",
  muted: "text-[var(--muted)]",
};

export default function ServerLog() {
  const lab = useSim((s) => s.lab);
  const log = useSim((s) => s.state?.serverLog ?? []);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [log]);

  return (
    <div className="panel flex flex-col overflow-hidden" style={{ maxHeight: 220 }}>
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border)] text-xs uppercase tracking-wider text-[var(--muted)]">
        <ScrollText size={14} className="text-[var(--accent)]" /> {lab?.serverLogTitle ?? "Journal serveur"}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2 mono text-[11px] leading-relaxed">
        {log.length === 0 ? (
          <div className="text-[var(--muted)]">En attente de trafic…</div>
        ) : (
          log.map((l) => (
            <div key={l.id} className={`${TONE[l.tone ?? "muted"]} whitespace-pre-wrap break-all`}>
              {l.text}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
