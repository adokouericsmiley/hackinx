"use client";

import { motion } from "framer-motion";
import { Cloud, Database, HardDrive, Laptop, Network, Router, Server, ShieldAlert, Monitor } from "lucide-react";
import { useSim } from "@/lib/store";
import type { Host, HostRole } from "@/lib/engine/types";

const ICONS: Record<HostRole, React.ComponentType<{ size?: number }>> = {
  attacker: ShieldAlert,
  router: Router,
  firewall: Router,
  web: Server,
  db: Database,
  mail: Server,
  dc: Server,
  file: HardDrive,
  workstation: Monitor,
  switch: Network,
  cloud: Cloud,
  internet: Cloud,
};

export default function InfraTopology() {
  const lab = useSim((s) => s.lab);
  const state = useSim((s) => s.state);
  if (!lab?.network || !state) return null;

  const { hosts, links, segments } = lab.network;
  const discovered = new Set(state.discovered.filter((d) => d.startsWith("host:")).map((d) => d.slice(5)));
  const compromised = new Set(state.compromised);

  const visible = (h: Host) => h.role === "attacker" || !h.hidden || discovered.has(h.ip);
  const byIp = new Map(hosts.map((h) => [h.ip, h]));

  return (
    <div className="panel h-full flex flex-col overflow-hidden">
      <div className="titlebar">
        <Network size={14} className="text-[var(--accent)]" />
        <span className="text-xs uppercase tracking-wider text-[var(--muted)]">Topologie réseau</span>
        <span className="ml-auto mono text-[11px] text-[var(--muted)]">
          {[...discovered].length} / {hosts.filter((h) => h.role !== "attacker").length} hôtes découverts
        </span>
      </div>
      <div className="flex-1 relative overflow-hidden">
        <div className="absolute inset-0 grid-bg" />

        {/* Segments */}
        {segments.map((s) => (
          <div
            key={s.id}
            className="absolute rounded-xl border border-dashed border-[var(--border-2)]"
            style={{ left: `${s.x}%`, top: `${s.y}%`, width: `${s.w}%`, height: `${s.h}%` }}
          >
            <span className="absolute -top-2.5 left-3 bg-[var(--panel)] px-2 text-[10px] text-[var(--muted)]">{s.label}</span>
          </div>
        ))}

        {/* Liens */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
          {links.map((l, i) => {
            const a = byIp.get(l.from);
            const b = byIp.get(l.to);
            if (!a || !b || !visible(a) || !visible(b)) return null;
            const active = compromised.has(a.ip) && compromised.has(b.ip);
            return (
              <line
                key={i}
                x1={`${a.x}%`}
                y1={`${a.y}%`}
                x2={`${b.x}%`}
                y2={`${b.y}%`}
                stroke={active ? "var(--danger)" : "var(--border-2)"}
                strokeWidth={active ? 2 : 1.5}
                strokeDasharray={active ? "0" : "4 4"}
              />
            );
          })}
        </svg>

        {/* Hôtes */}
        {hosts.map((h) => {
          if (!visible(h)) return null;
          const Icon = ICONS[h.role] ?? Server;
          const isAttacker = h.role === "attacker";
          const isComp = compromised.has(h.ip);
          const openPorts = state.discovered.filter((d) => d.startsWith(`port:${h.ip}:`)).length;
          return (
            <motion.div
              key={h.ip}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                  isAttacker
                    ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)]"
                    : isComp
                      ? "bg-red-500/15 border-red-500 text-red-400"
                      : "bg-[var(--panel-2)] border-[var(--border-2)] text-[var(--text)]"
                }`}
              >
                <Icon size={20} />
              </div>
              <div className="mt-1 text-[10px] text-center leading-tight">
                <div className={`font-medium ${isComp ? "text-red-400" : "text-[var(--text)]"}`}>{h.hostname.split(".")[0]}</div>
                <div className="mono text-[9px] text-[var(--muted)]">{h.ip}</div>
                {openPorts > 0 && <div className="text-[9px] text-[var(--accent-2)]">{openPorts} port(s)</div>}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
