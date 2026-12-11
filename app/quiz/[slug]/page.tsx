import Link from "next/link";
import { getQuiz } from "@/lib/quizzes";
import Quiz from "@/components/Quiz";

export default async function QuizPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const quiz = getQuiz(slug);

  if (!quiz) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-xl font-bold">Quiz introuvable</h1>
        <Link href="/quiz" className="text-[var(--accent)] mt-4 inline-block">
          ← Retour aux quiz
        </Link>
      </div>
    );
  }

  return <Quiz quiz={quiz} />;
}
