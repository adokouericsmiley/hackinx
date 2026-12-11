"use client";

import { Activity, Cpu, Gauge, MemoryStick, Users } from "lucide-react";
import { useSim } from "@/lib/store";
import { fmtNum } from "@/lib/engine/helpers";

function Meter({
  icon,
  label,
  value,
  display,
  pct,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  display: string;
  pct: number;
  danger?: boolean;
}) {
  const p = Math.min(100, pct);
  const color = danger && p > 85 ? "var(--danger)" : p > 60 ? "var(--warn)" : "var(--accent-2)";
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="flex items-center gap-1.5 text-[var(--muted)]">
          {icon} {label}
        </span>
        <span className="mono font-medium" style={{ color }}>
          {display}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[var(--border)] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${p}%`, background: color }} />
      </div>
    </div>
  );
}

export default function ServerGauges() {
  const state = useSim((s) => s.state);
  if (!state) return null;
  const { cpu, ram, requestsPerSec, latencyMs, connections } = state;

  return (
    <div className="panel p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--muted)] mb-3">
        <Gauge size={14} className="text-[var(--accent)]" /> Charge serveur
      </div>
      <div className="space-y-3">
        <Meter icon={<Cpu size={13} />} label="CPU" value={cpu} display={`${Math.round(cpu)} %`} pct={cpu} danger />
        <Meter icon={<MemoryStick size={13} />} label="RAM" value={ram} display={`${Math.round(ram)} %`} pct={ram} danger />
        <Meter
          icon={<Activity size={13} />}
          label="Requêtes / s"
          value={requestsPerSec}
          display={`${fmtNum(requestsPerSec)}`}
          pct={(requestsPerSec / 6000) * 100}
          danger
        />
        <Meter
          icon={<Users size={13} />}
          label="Connexions"
          value={connections}
          display={`${connections} / 150`}
          pct={(connections / 150) * 100}
          danger
        />
        <Meter
          icon={<Activity size={13} />}
          label="Latence"
          value={latencyMs}
          display={latencyMs >= 1000 ? `${(latencyMs / 1000).toFixed(1)} s` : `${Math.round(latencyMs)} ms`}
          pct={(latencyMs / 3000) * 100}
          danger
        />
      </div>
    </div>
  );
}
