"use client";

import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Radio } from "lucide-react";
import { useSim } from "@/lib/store";
import { fmtNum } from "@/lib/engine/helpers";

export default function TrafficChart() {
  const state = useSim((s) => s.state);
  if (!state) return null;
  const data = state.metrics.map((m) => ({ t: m.t, rps: m.rps, cpu: m.cpu }));
  const underAttack = state.attack.kind !== null;

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-2 text-xs uppercase tracking-wider text-[var(--muted)]">
          <Radio size={14} className={underAttack ? "text-[var(--danger)] animate-pulse" : "text-[var(--accent)]"} /> Trafic en direct
        </span>
        <span className="mono text-xs text-[var(--muted)]">
          {fmtNum(state.totalRequests)} req · {fmtNum(state.blockedRequests)} bloquées
        </span>
      </div>
      <div style={{ height: 150 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 6, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="rps" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.5} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#1c2a3a" strokeDasharray="3 3" />
            <XAxis dataKey="t" hide />
            <YAxis tick={{ fill: "#8193a6", fontSize: 10 }} width={46} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : `${v}`)} />
            <Tooltip
              contentStyle={{ background: "#0e1621", border: "1px solid #1c2a3a", borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: "#8193a6" }}
              formatter={(v, n) => [n === "rps" ? `${fmtNum(Number(v))} req/s` : `${v} %`, n === "rps" ? "Trafic" : "CPU"]}
              labelFormatter={() => ""}
            />
            <Area type="monotone" dataKey="rps" stroke="var(--accent)" strokeWidth={2} fill="url(#rps)" isAnimationActive={false} />
            <Line type="monotone" dataKey="cpu" stroke="var(--warn)" strokeWidth={1.5} dot={false} isAnimationActive={false} yAxisId={0} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
