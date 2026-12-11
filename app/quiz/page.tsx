"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, Trophy } from "lucide-react";
import { QUIZZES } from "@/lib/quizzes";
import { loadProgress } from "@/lib/store";

export default function QuizListPage() {
  const [scores, setScores] = useState<Record<string, number>>({});
  // Lecture des scores (localStorage) après montage, pour éviter tout décalage d'hydratation.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setScores(loadProgress().quizzesDone), []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quiz</h1>
        <p className="text-[var(--muted)] mt-1">Validez vos acquis. Chaque réponse est corrigée, expliquée et référencée (OWASP / CWE).</p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {QUIZZES.map((q) => {
          const best = scores[q.slug];
          return (
            <Link key={q.slug} href={`/quiz/${q.slug}`} className="card p-5 hover:border-[var(--accent)] transition-colors flex flex-col">
              <div className="flex items-center gap-2 font-semibold">
                <GraduationCap size={18} className="text-[var(--accent)]" />
                {q.title}
              </div>
              <p className="mt-2 text-sm text-[var(--muted)] flex-1">{q.description}</p>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-[var(--muted)]">{q.questions.length} questions</span>
                {best !== undefined && (
                  <span className="flex items-center gap-1 text-[var(--accent-2)]">
                    <Trophy size={12} /> meilleur : {best}%
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
