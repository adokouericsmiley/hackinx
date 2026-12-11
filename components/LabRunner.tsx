"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, PartyPopper, RotateCcw, Trophy } from "lucide-react";
import { useSim, markLabDone, loadProgress } from "@/lib/store";
import { isLabComplete } from "@/lib/engine/simulationEngine";
import { getLab, getNextLab } from "@/lib/labs";
import type { LabDefinition, PanelKind } from "@/lib/engine/types";
import EthicsBanner from "@/components/EthicsBanner";
import Terminal from "@/components/Terminal";
import SplitView from "@/components/SplitView";
import VictimSite from "@/components/VictimSite";
import ServerGauges from "@/components/ServerGauges";
import TrafficChart from "@/components/TrafficChart";
import ServerLog from "@/components/ServerLog";
import InfraTopology from "@/components/InfraTopology";
import Inventory from "@/components/Inventory";
import Loot from "@/components/Loot";
import PacketCapture from "@/components/PacketCapture";
import LabBriefing from "@/components/LabBriefing";
import DefensePanel from "@/components/DefensePanel";
import Explanation from "@/components/Explanation";
import CoachBar from "@/components/CoachBar";
import OnboardingTour from "@/components/OnboardingTour";

const DIFF_COLOR: Record<string, string> = {
  Débutant: "text-[var(--accent-2)] border-[var(--accent-2)]/40",
  Intermédiaire: "text-amber-300 border-amber-400/40",
  Avancé: "text-[var(--danger)] border-red-500/40",
};

export default function LabRunner({ slug }: { slug: string }) {
  const lab = getLab(slug);
  if (!lab) return null;
  return <LabView lab={lab} />;
}

function LabView({ lab }: { lab: LabDefinition }) {
  const init = useSim((s) => s.init);
  const tick = useSim((s) => s.tick);
  const reset = useSim((s) => s.reset);
  const state = useSim((s) => s.state);
  const ready = useSim((s) => s.lab?.slug === lab.slug && !!s.state);

  useEffect(() => {
    init(lab);
  }, [lab, init]);

  useEffect(() => {
    const id = setInterval(() => tick(), 500);
    return () => clearInterval(id);
  }, [tick]);

  const complete = state ? isLabComplete(lab, state.flags) : false;
  useEffect(() => {
    if (complete) markLabDone(lab.slug);
  }, [complete, lab.slug]);

  if (!ready || !state) {
    return <div className="panel p-10 text-center text-[var(--muted)]">Initialisation du lab…</div>;
  }

  return (
    <div className="space-y-5">
      {/* En-tête */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <Link href="/labs" className="text-sm text-[var(--muted)] hover:text-[var(--text)]">
            ← Catalogue
          </Link>
          <h1 className="text-2xl font-bold mt-1">{lab.title}</h1>
          <div className="flex items-center gap-2 mt-2 text-xs">
            <span className={`px-2 py-0.5 rounded-full border ${DIFF_COLOR[lab.difficulty]}`}>{lab.difficulty}</span>
            <span className="px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--muted)]">
              {lab.category}
            </span>
            <span className="text-[var(--muted)]">~{lab.duration} min</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={state.status} />
          <button
            onClick={reset}
            className="inline-flex items-center gap-1.5 text-sm border border-[var(--border)] px-3 py-1.5 rounded-lg hover:border-[var(--accent)]"
          >
            <RotateCcw size={14} /> Réinitialiser
          </button>
        </div>
      </div>

      <EthicsBanner />

      <div className="grid grid-cols-[290px_minmax(0,1fr)] gap-5 items-start">
        <div className="sticky top-20">
          <LabBriefing lab={lab} />
        </div>

        <div className="space-y-4 min-w-0">
          {complete ? <CompletionBanner lab={lab} /> : <CoachBar lab={lab} />}

          {/* Écran partagé */}
          <SplitView left={<Terminal />} right={<RightPanels panels={lab.panels} />} height="72vh" />

          <DefensePanel lab={lab} />
          <Explanation lab={lab} />
        </div>
      </div>

      <Toasts />
      <OnboardingTour />
    </div>
  );
}

function RightPanels({ panels }: { panels: PanelKind[] }) {
  const hasBrowser = panels.includes("browser");
  const hasTopology = panels.includes("topology");
  const mainPanel = hasBrowser ? <VictimSite /> : hasTopology ? <InfraTopology /> : <VictimSite />;

  return (
    <div className="h-full flex flex-col gap-4 overflow-y-auto pr-0.5">
      <div className="flex-1 min-h-[300px]">{mainPanel}</div>
      <div className="space-y-4 shrink-0">
        {panels.includes("gauges") && <ServerGauges />}
        {panels.includes("traffic") && <TrafficChart />}
        {panels.includes("inventory") && <Inventory />}
        {panels.includes("capture") && <PacketCapture />}
        <Loot />
        {panels.includes("serverlog") && <ServerLog />}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    online: { label: "en ligne", cls: "border-green-500/40 text-green-400 bg-green-500/10" },
    degraded: { label: "dégradée", cls: "border-amber-400/40 text-amber-300 bg-amber-400/10" },
    down: { label: "hors service", cls: "border-red-500/40 text-red-400 bg-red-500/10" },
    defaced: { label: "défigurée", cls: "border-purple-500/40 text-purple-400 bg-purple-500/10" },
    breached: { label: "compromise", cls: "border-red-500/40 text-red-400 bg-red-500/10" },
  };
  const s = map[status] ?? map.online;
  return <span className={`text-sm px-3 py-1.5 rounded-lg border ${s.cls}`}>Cible : {s.label}</span>;
}

function CompletionBanner({ lab }: { lab: LabDefinition }) {
  const [next, setNext] = useState<ReturnType<typeof getNextLab>>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- progression lue dans localStorage après montage
  useEffect(() => setNext(getNextLab(loadProgress().labsDone, lab.slug)), [lab.slug]);
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card p-5 border-[var(--accent-2)]/40 bg-[var(--accent-2)]/5 flex items-center gap-4"
    >
      <Trophy size={28} className="text-[var(--accent-2)] shrink-0" />
      <div className="flex-1">
        <div className="font-semibold text-[var(--accent-2)]">Lab terminé — tous les objectifs sont validés !</div>
        <p className="text-sm text-[var(--muted)]">
          Lisez « Comprendre & corriger » ci-dessous, validez vos acquis au quiz, puis enchaînez sur le lab suivant.
        </p>
      </div>
      {lab.quiz && (
        <Link
          href={`/quiz/${lab.quiz}`}
          className="inline-flex items-center gap-1.5 border border-[var(--accent-2)]/50 text-[var(--accent-2)] font-semibold px-4 py-2 rounded-lg hover:bg-[var(--accent-2)]/10"
        >
          Quiz
        </Link>
      )}
      {next && (
        <Link
          href={`/labs/${next.slug}`}
          className="inline-flex items-center gap-1.5 bg-[var(--accent-2)] text-slate-900 font-semibold px-4 py-2 rounded-lg hover:brightness-110"
        >
          Lab suivant : {next.title} <ArrowRight size={16} />
        </Link>
      )}
    </motion.div>
  );
}

function Toasts() {
  const justCompleted = useSim((s) => s.justCompleted);
  const clear = useSim((s) => s.clearCompleted);

  useEffect(() => {
    if (!justCompleted.length) return;
    const id = setTimeout(clear, 3200);
    return () => clearTimeout(id);
  }, [justCompleted, clear]);

  return (
    <div className="fixed bottom-6 right-6 z-50 space-y-2">
      <AnimatePresence>
        {justCompleted.slice(-3).map((title, i) => (
          <motion.div
            key={title + i}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            className="flex items-center gap-2 bg-[var(--panel)] border border-[var(--accent-2)]/50 rounded-xl px-4 py-2.5 shadow-lg"
          >
            {title.toLowerCase().includes("terminé") ? (
              <PartyPopper size={16} className="text-[var(--accent-2)]" />
            ) : (
              <CheckCircle2 size={16} className="text-[var(--accent-2)]" />
            )}
            <span className="text-sm">
              Objectif validé : <strong>{title}</strong>
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
