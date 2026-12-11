"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookMarked, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import type { Quiz as QuizType } from "@/lib/quizzes";
import { markQuizDone } from "@/lib/store";

export default function Quiz({ quiz }: { quiz: QuizType }) {
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [wrong, setWrong] = useState<string[]>([]);

  const question = quiz.questions[current];
  const answered = selected !== null;
  const isLast = current === quiz.questions.length - 1;
  const pct = Math.round((score / quiz.questions.length) * 100);

  useEffect(() => {
    if (done) markQuizDone(quiz.slug, pct);
  }, [done, pct, quiz.slug]);

  function choose(i: number) {
    if (answered) return;
    setSelected(i);
    if (i === question.answer) setScore((s) => s + 1);
    else setWrong((w) => [...w, question.topic ?? question.q]);
  }

  function next() {
    if (isLast) setDone(true);
    else {
      setCurrent((c) => c + 1);
      setSelected(null);
    }
  }

  function restart() {
    setCurrent(0);
    setSelected(null);
    setScore(0);
    setDone(false);
    setWrong([]);
  }

  if (done) {
    const topicsToReview = [...new Set(wrong)];
    return (
      <div className="card p-8 text-center max-w-xl mx-auto">
        <h1 className="text-2xl font-bold">Résultat</h1>
        <div className="text-5xl font-black mt-4 glow">
          {score}/{quiz.questions.length}
        </div>
        <p className="text-[var(--muted)] mt-2">{pct}% de bonnes réponses</p>
        <div className="mt-4 h-2 rounded-full bg-[var(--border)] overflow-hidden max-w-xs mx-auto">
          <div className="h-full rounded-full bg-[var(--accent-2)]" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-5 text-sm">
          {pct >= 80 ? "Excellent ! Vos réflexes défensifs sont solides." : pct >= 50 ? "Pas mal — revoyez les thèmes manqués et réessayez." : "Reprenez les labs et le cours, puis retentez."}
        </p>
        {topicsToReview.length > 0 && (
          <div className="mt-4 text-sm text-left bg-black/20 border border-[var(--border)] rounded-lg px-4 py-3">
            <span className="text-[var(--muted)]">À revoir : </span>
            {topicsToReview.join(", ")}
          </div>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button onClick={restart} className="inline-flex items-center gap-2 bg-[var(--accent)] text-slate-900 font-semibold px-4 py-2 rounded-lg hover:brightness-110">
            <RotateCcw size={16} /> Recommencer
          </button>
          <Link href="/quiz" className="border border-[var(--border)] px-4 py-2 rounded-lg hover:border-[var(--accent)]">
            Autres quiz
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between text-sm text-[var(--muted)]">
        <Link href="/quiz" className="hover:text-[var(--text)]">
          ← Quiz
        </Link>
        <span>
          Question {current + 1} / {quiz.questions.length}
        </span>
      </div>

      <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
        <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${(current / quiz.questions.length) * 100}%` }} />
      </div>

      <div className="card p-6">
        {question.topic && <span className="text-xs text-[var(--accent)] border border-[var(--accent)]/30 rounded-full px-2 py-0.5">{question.topic}</span>}
        <h1 className="text-lg font-semibold mt-3">{question.q}</h1>

        <div className="mt-4 space-y-2">
          {question.options.map((opt, i) => {
            const correct = i === question.answer;
            const chosen = i === selected;
            let cls = "border-[var(--border)] hover:border-[var(--accent)]";
            if (answered && correct) cls = "border-[var(--accent-2)] bg-[var(--accent-2)]/10";
            else if (answered && chosen && !correct) cls = "border-[var(--danger)] bg-red-500/10";
            return (
              <button
                key={i}
                onClick={() => choose(i)}
                disabled={answered}
                className={`w-full text-left px-4 py-2.5 rounded-lg border transition-colors flex items-center justify-between ${cls} disabled:cursor-default`}
              >
                <span>{opt}</span>
                {answered && correct && <CheckCircle2 size={18} className="text-[var(--accent-2)]" />}
                {answered && chosen && !correct && <XCircle size={18} className="text-[var(--danger)]" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="mt-4 text-sm bg-black/25 border border-[var(--border)] rounded-lg px-4 py-3 space-y-2">
            <p>
              <strong className={selected === question.answer ? "text-[var(--accent-2)]" : "text-amber-300"}>
                {selected === question.answer ? "Correct. " : "Pas tout à fait. "}
              </strong>
              {question.explain}
            </p>
            {question.ref && (
              <p className="text-xs text-[var(--muted)] flex items-center gap-1.5">
                <BookMarked size={12} /> {question.ref}
              </p>
            )}
          </div>
        )}

        {answered && (
          <button onClick={next} className="mt-4 bg-[var(--accent)] text-slate-900 font-semibold px-4 py-2 rounded-lg hover:brightness-110">
            {isLast ? "Voir le résultat" : "Question suivante"}
          </button>
        )}
      </div>
    </div>
  );
}
