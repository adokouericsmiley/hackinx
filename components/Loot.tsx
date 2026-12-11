"use client";

import { Database } from "lucide-react";
import { useSim } from "@/lib/store";

/** Affiche le « butin » exfiltré (données simulées) récupéré au fil du lab. */
export default function Loot() {
  const loot = useSim((s) => s.state?.loot ?? []);
  if (!loot.length) return null;

  return (
    <div className="panel p-4" style={{ maxHeight: 280, overflowY: "auto" }}>
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--muted)] mb-3">
        <Database size={14} className="text-[var(--danger)]" /> Butin exfiltré (simulé)
      </div>
      <div className="space-y-4">
        {loot.map((item) => (
          <div key={item.id}>
            <div className="text-sm font-medium text-[var(--text)] mb-1">{item.title}</div>
            {item.kind === "table" && item.rows ? (
              <div className="overflow-x-auto rounded-lg border border-red-500/30">
                <table className="w-full text-xs mono">
                  {item.columns && (
                    <thead>
                      <tr className="bg-red-500/10 text-[var(--muted)]">
                        {item.columns.map((c) => (
                          <th key={c} className="text-left px-2 py-1 font-medium">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {item.rows.map((r, i) => (
                      <tr key={i} className="border-t border-red-500/20 text-[var(--danger)]">
                        {r.map((c, j) => (
                          <td key={j} className="px-2 py-1 break-all">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <pre className="bg-black/40 border border-red-500/30 rounded-lg p-2 text-xs text-[var(--danger)] mono whitespace-pre-wrap break-all">
                {item.text}
              </pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
