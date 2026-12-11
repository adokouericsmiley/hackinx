"use client";

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Radio } from "lucide-react";
import { useSim } from "@/lib/store";

/** Flux de paquets « capturés » (MITM) — tout est simulé. */
export default function PacketCapture() {
  const packets = useSim((s) => s.state?.packets ?? []);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [packets]);

  return (
    <div className="panel flex flex-col overflow-hidden" style={{ maxHeight: 240 }}>
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border)] text-xs uppercase tracking-wider text-[var(--muted)]">
        <Radio size={14} className={packets.length ? "text-[var(--danger)] animate-pulse" : "text-[var(--accent)]"} /> Capture de paquets
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-2 mono text-[11px] space-y-1">
        {packets.length === 0 ? (
          <div className="text-[var(--muted)]">Aucun paquet intercepté. Lancez l&apos;attaque MITM.</div>
        ) : (
          packets.map((p) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex items-center gap-2 ${p.intercepted ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}
            >
              <span className="text-[var(--muted)]">{p.from}</span>
              <span className="text-[var(--accent)]">→</span>
              <span className="text-[var(--muted)]">{p.to}</span>
              <span className="truncate">{p.label}</span>
              {p.intercepted && <span className="ml-auto text-[9px] border border-red-500/40 rounded px-1">MITM</span>}
            </motion.div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
}
