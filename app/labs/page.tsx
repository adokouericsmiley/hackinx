"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Play, Globe, Network, Sparkles } from "lucide-react";
import { CATALOG, PATH_ORDER, getNextLab, type CatalogEntry } from "@/lib/labs";
import LearningPath from "@/components/LearningPath";
import { loadProgress } from "@/lib/store";
import EthicsBanner from "@/components/EthicsBanner";

export default function LabsPage() {
  const [done, setDone] = useState<string[]>([]);
  // Lecture de la progression (localStorage) après montage, pour éviter tout décalage d'hydratation.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDone(loadProgress().labsDone), []);

  const byPath = [...CATALOG].sort((a, b) => PATH_ORDER.indexOf(a.slug) - PATH_ORDER.indexOf(b.slug));
  const web = byPath.filter((l) => l.category === "Web");
  const infra = byPath.filter((l) => l.category === "Infra");
  const next = getNextLab(done)?.slug;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Catalogue des labs</h1>
        <p className="text-[var(--muted)] mt-1 max-w-3xl">
          Chaque lab ouvre un écran partagé : terminal à gauche, cible simulée à droite, et un coach qui vous guide
          étape par étape. Suivez le parcours conseillé ou piochez librement.
        </p>
      </div>

      <EthicsBanner />

      <LearningPath compact />

      <Section
        title="Failles Web"
        icon={<Globe size={18} className="text-[var(--accent)]" />}
        labs={web}
        done={done}
        next={next}
      />
      <Section
        title="Pentest Infrastructure"
        icon={<Network size={18} className="text-[var(--accent)]" />}
        labs={infra}
        done={done}
        next={next}
      />
    </div>
  );
}

function Section({
  title,
  icon,
  labs,
  done,
  next,
}: {
  title: string;
  icon: React.ReactNode;
  labs: CatalogEntry[];
  done: string[];
  next?: string;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
        {icon} {title}
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {labs.map((l) => (
          <LabCard key={l.slug} lab={l} done={done.includes(l.slug)} recommended={next === l.slug} />
        ))}
      </div>
    </section>
  );
}

const DIFF: Record<string, string> = {
  Débutant: "text-[var(--accent-2)]",
  Intermédiaire: "text-amber-300",
  Avancé: "text-[var(--danger)]",
};

function LabCard({ lab, done, recommended }: { lab: CatalogEntry; done: boolean; recommended: boolean }) {
  const order = PATH_ORDER.indexOf(lab.slug) + 1;
  return (
    <Link href={`/labs/${lab.slug}`} className="block h-full">
      <div
        className={`card p-5 h-full flex flex-col transition-colors hover:border-[var(--accent)] ${
          recommended ? "border-[var(--accent)]/60 shadow-[0_0_0_3px_rgba(34,211,238,0.08)]" : ""
        } ${done ? "border-[var(--accent-2)]/30" : ""}`}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span className="mono text-[10px] text-[var(--muted)] border border-[var(--border-2)] rounded px-1.5">
              #{order}
            </span>
            <span className={`text-xs font-medium ${DIFF[lab.difficulty]}`}>{lab.difficulty}</span>
          </span>
          {done ? (
            <span className="text-xs text-[var(--accent-2)] flex items-center gap-1">✓ terminé</span>
          ) : recommended ? (
            <span className="text-xs text-[var(--accent)] flex items-center gap-1 font-medium">
              <Sparkles size={12} /> recommandé
            </span>
          ) : (
            <span className="text-xs text-[var(--muted)] flex items-center gap-1">
              <Play size={12} /> à faire
            </span>
          )}
        </div>
        <h3 className="mt-3 font-semibold">{lab.title}</h3>
        <p className="mt-1 text-sm text-[var(--muted)] flex-1">{lab.summary}</p>
        <div className="mt-3 flex items-center gap-3 text-xs text-[var(--muted)]">
          <span className="flex items-center gap-1">
            <Clock size={12} /> {lab.duration} min
          </span>
          <span className="mono truncate">{lab.tags.slice(0, 2).join(" · ")}</span>
        </div>
      </div>
    </Link>
  );
}
