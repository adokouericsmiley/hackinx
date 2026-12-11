"use client";

import { Boxes, KeyRound } from "lucide-react";
import { useSim } from "@/lib/store";

export default function Inventory() {
  const lab = useSim((s) => s.lab);
  const state = useSim((s) => s.state);
  if (!lab?.network || !state) return null;

  const discovered = new Set(state.discovered);
  const hosts = lab.network.hosts.filter(
    (h) => h.role !== "attacker" && (discovered.has(`host:${h.ip}`) || state.discovered.some((d) => d.includes(h.ip))),
  );

  return (
    <div className="panel p-4" style={{ maxHeight: 260, overflowY: "auto" }}>
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--muted)] mb-3">
        <Boxes size={14} className="text-[var(--accent)]" /> Inventaire découvert
      </div>
      {hosts.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Lancez un scan pour peupler l&apos;inventaire.</p>
      ) : (
        <div className="space-y-3">
          {hosts.map((h) => {
            const ports = h.ports.filter((p) => state.discovered.includes(`port:${h.ip}:${p.port}`));
            return (
              <div key={h.ip} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-[var(--text)]">{h.hostname}</span>
                  <span className="mono text-xs text-[var(--muted)]">{h.ip}</span>
                  {state.compromised.includes(h.ip) && (
                    <span className="text-[10px] text-red-400 border border-red-500/40 rounded px-1.5 flex items-center gap-1">
                      <KeyRound size={10} /> compromis
                    </span>
                  )}
                </div>
                {ports.length > 0 && (
                  <ul className="mt-1 ml-2 space-y-0.5">
                    {ports.map((p) => (
                      <li key={p.port} className="mono text-xs text-[var(--muted)]">
                        <span className="text-[var(--accent-2)]">{p.port}/{p.proto ?? "tcp"}</span> {p.service}
                        {state.discovered.includes(`versions:${h.ip}`) && <span className="text-[var(--muted)]"> — {p.version}</span>}
                        {p.vuln && state.discovered.includes(`vuln:${h.ip}:${p.port}`) && (
                          <span className="text-[var(--danger)]"> ⚠ {p.vuln.id}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
