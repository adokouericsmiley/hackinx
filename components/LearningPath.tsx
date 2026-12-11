"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Route, Trophy } from "lucide-react";
import { CATALOG, LEARNING_PATH, PATH_ORDER, getNextLab } from "@/lib/labs";
import { loadProgress, type Progress } from "@/lib/store";

/** Parcours recommandé : progression globale + bouton « Continuer ». */
export default function LearningPath({ compact = false }: { compact?: boolean }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- progression lue dans localStorage après montage
  useEffect(() => setProgress(loadProgress()), []);

  const done = progress?.labsDone ?? [];
  const doneCount = PATH_ORDER.filter((s) => done.includes(s)).length;
  const pct = Math.round((doneCount / PATH_ORDER.length) * 100);
  const next = getNextLab(done);
  const title = (slug: string) => CATALOG.find((c) => c.slug === slug)?.title ?? slug;

  return (
    <section className="card p-6">
      <div className="flex items-center gap-6">
        <div className="flex-1">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Route size={20} className="text-[var(--accent)]" /> Parcours guidé
          </h2>
          <p className="text-sm text-[var(--muted)] mt-1">
            {doneCount === 0
              ? "Pas encore commencé : suivez l'ordre conseillé, de la reconnaissance jusqu'au pivot réseau."
              : next
                ? `${doneCount} lab${doneCount > 1 ? "s" : ""} terminé${doneCount > 1 ? "s" : ""} sur ${PATH_ORDER.length}. On continue ?`
                : "Parcours terminé. Bravo ! Passez le quiz final pour valider vos acquis."}
          </p>
          <div className="mt-3 h-2 rounded-full bg-[var(--border)] overflow-hidden max-w-xl">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)] transition-[width] duration-700"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {next ? (
          <Link
            href={`/labs/${next.slug}`}
            className="shrink-0 inline-flex items-center gap-2 bg-[var(--accent)] text-slate-900 font-semibold px-5 py-3 rounded-lg hover:brightness-110"
          >
            {doneCount === 0 ? "Commencer" : "Continuer"} : {next.title} <ArrowRight size={17} />
          </Link>
        ) : (
          <Link
            href="/quiz/final"
            className="shrink-0 inline-flex items-center gap-2 bg-[var(--accent-2)] text-slate-900 font-semibold px-5 py-3 rounded-lg hover:brightness-110"
          >
            <Trophy size={17} /> Quiz final
          </Link>
        )}
      </div>

      {!compact && (
        <div className="mt-6 grid grid-cols-4 gap-3">
          {LEARNING_PATH.map((stage) => {
            const stageDone = stage.slugs.every((s) => done.includes(s));
            return (
              <div
                key={stage.title}
                className={`rounded-xl border p-4 ${stageDone ? "border-[var(--accent-2)]/40 bg-[var(--accent-2)]/5" : "border-[var(--border)]"}`}
              >
                <div className="font-semibold text-sm">{stage.title}</div>
                <div className="text-xs text-[var(--muted)] mt-0.5 mb-3">{stage.goal}</div>
                <ul className="space-y-1.5">
                  {stage.slugs.map((slug) => {
                    const ok = done.includes(slug);
                    const isNext = next?.slug === slug;
                    return (
                      <li key={slug}>
                        <Link
                          href={`/labs/${slug}`}
                          className={`flex items-center gap-2 text-sm hover:text-[var(--accent)] ${
                            ok
                              ? "text-[var(--accent-2)]"
                              : isNext
                                ? "text-[var(--text)] font-medium"
                                : "text-[var(--muted)]"
                          }`}
                        >
                          {ok ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <Circle size={14} className={isNext ? "text-[var(--accent)]" : ""} />
                          )}
                          <span className="truncate">{title(slug)}</span>
                          {isNext && (
                            <span className="ml-auto text-[10px] text-[var(--accent)] border border-[var(--accent)]/40 rounded px-1">
                              suivant
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
