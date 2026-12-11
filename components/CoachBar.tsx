"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Eye, Lightbulb, ShieldCheck, Sparkles, Swords, Trophy } from "lucide-react";
import { useSim } from "@/lib/store";
import { guide } from "@/lib/guide";
import type { LabDefinition } from "@/lib/engine/types";

/**
 * Coach pas-à-pas affiché au-dessus de l'écran partagé :
 * étape en cours, explication, indice progressif et commande à insérer.
 */
export default function CoachBar({ lab }: { lab: LabDefinition }) {
  const state = useSim((s) => s.state);
  const pending = useSim((s) => !!s.prompt);
  const setDraft = useSim((s) => s.setDraft);
  const [reveal, setReveal] = useState(0); // 0 = rien, 1 = indice, 2 = commande

  const g = state ? guide(lab, state, pending) : null;
  const stepKey = g ? `${g.step.flag}:${pending}:${g.command ?? ""}` : "done";

  // Nouvelle étape → on repart d'un indice masqué (l'apprenant cherche d'abord).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- réinitialisation liée au changement d'étape
    setReveal(pending ? 2 : 0);
  }, [stepKey, pending]);

  if (!state) return null;

  const done = lab.steps.filter((s) => state.flags.includes(s.flag)).length;
  const pct = Math.round((done / lab.steps.length) * 100);

  if (!g) {
    return (
      <div className="panel px-5 py-4 flex items-center gap-3 border-[var(--accent-2)]/40">
        <Trophy size={20} className="text-[var(--accent-2)]" />
        <div className="text-sm">
          <strong className="text-[var(--accent-2)]">Mission accomplie.</strong>{" "}
          <span className="text-[var(--muted)]">Lisez « Comprendre & corriger » plus bas puis passez au quiz.</span>
        </div>
        <Progress pct={100} />
      </div>
    );
  }

  const isDefense = !!g.step.defense;
  const insert = () => g.command && setDraft(g.command);

  return (
    <div className={`panel overflow-hidden ${isDefense ? "border-[var(--accent-3)]/40" : "border-[var(--accent)]/30"}`}>
      <div className="flex items-stretch">
        {/* Numéro d'étape */}
        <div
          className={`w-[92px] shrink-0 flex flex-col items-center justify-center border-r border-[var(--border)] ${
            isDefense ? "bg-[var(--accent-3)]/10 text-[var(--accent-3)]" : "bg-[var(--accent)]/10 text-[var(--accent)]"
          }`}
        >
          {isDefense ? <ShieldCheck size={18} /> : <Swords size={18} />}
          <div className="text-[11px] uppercase tracking-wider mt-1">Étape</div>
          <div className="text-lg font-bold leading-none mono">
            {g.index + 1}
            <span className="text-xs opacity-60">/{g.total}</span>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={stepKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="flex-1 min-w-0 px-5 py-3.5"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-amber-300 shrink-0" />
              <span className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
                {isDefense ? "Côté défense" : "Votre objectif"}
              </span>
            </div>
            <div className="font-semibold mt-0.5">{g.step.title}</div>
            <p className="text-sm text-[var(--muted)] mt-0.5">{g.why}</p>

            {g.step.observe && g.command && (
              <p className="text-xs text-[var(--accent)]/80 mt-1.5 flex items-center gap-1.5">
                <Eye size={12} /> {g.step.observe}
              </p>
            )}

            {/* Révélation progressive */}
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              {reveal === 0 && (
                <button
                  onClick={() => setReveal(1)}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-300 border border-amber-400/30 bg-amber-400/10 rounded-lg px-3 py-1.5 hover:bg-amber-400/20"
                >
                  <Lightbulb size={13} /> Besoin d&apos;un indice ?
                </button>
              )}

              {reveal >= 1 && !pending && (
                <div className="text-xs text-amber-200/90 bg-amber-400/5 border border-amber-400/20 rounded-lg px-3 py-1.5">
                  💡 {g.step.hint}
                </div>
              )}

              {reveal === 1 && g.command && (
                <button
                  onClick={() => setReveal(2)}
                  className="text-xs text-[var(--muted)] underline underline-offset-2 hover:text-[var(--text)]"
                >
                  Montrer la commande
                </button>
              )}

              {reveal === 2 && g.command && (
                <div className="flex items-center gap-2 min-w-0 max-w-full">
                  <code className="mono text-xs bg-black/40 border border-[var(--border)] rounded-lg px-3 py-1.5 text-[var(--accent)] truncate max-w-[640px]">
                    {g.secret ? "•".repeat(g.command.length) : `$ ${g.command}`}
                  </code>
                  <button
                    onClick={insert}
                    className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold bg-[var(--accent)] text-slate-900 rounded-lg px-3 py-1.5 hover:brightness-110"
                    title="Pré-remplit le terminal : appuyez ensuite sur Entrée"
                  >
                    <CornerDownLeft size={13} /> Insérer dans le terminal
                  </button>
                </div>
              )}

              {!g.command && reveal >= 1 && (
                <span className="text-xs text-[var(--muted)] italic">
                  Pas de commande : observez la cible à droite.
                </span>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="w-[170px] shrink-0 px-4 py-3.5 border-l border-[var(--border)] flex flex-col justify-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--muted)]">Progression</div>
          <div className="text-lg font-bold mono">{pct}%</div>
          <Progress pct={pct} />
          <div className="text-[11px] text-[var(--muted)] mt-1">
            {done}/{lab.steps.length} objectifs
          </div>
        </div>
      </div>
    </div>
  );
}

function Progress({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 w-full min-w-[80px] rounded-full bg-[var(--border)] overflow-hidden mt-1">
      <motion.div
        className="h-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)]"
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.5 }}
      />
    </div>
  );
}
