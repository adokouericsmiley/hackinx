"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Compass, Monitor, ShieldCheck, TerminalSquare, X } from "lucide-react";

const KEY = "hackinx:onboarded:v1";

const SLIDES = [
  {
    icon: <Compass size={26} />,
    title: "Bienvenue dans votre premier lab",
    text: "Chaque lab est une mission courte. Le coach en haut de l'écran vous indique toujours l'étape suivante : vous n'êtes jamais bloqué.",
  },
  {
    icon: <TerminalSquare size={26} />,
    title: "À gauche : votre terminal",
    text: "Tapez les commandes comme sur une vraie machine. Tab complète, ↑/↓ rappelle l'historique. Le coach peut pré-remplir la commande : relisez-la, puis validez avec Entrée.",
  },
  {
    icon: <Monitor size={26} />,
    title: "À droite : la cible réagit",
    text: "Site web, réseau, jauges serveur… Observez l'effet de chaque commande en direct. C'est là que se trouve la vraie leçon.",
  },
  {
    icon: <ShieldCheck size={26} />,
    title: "Puis vous défendez",
    text: "Les dernières étapes activent une contre-mesure et rejouent l'attaque, qui échoue. Terminez par « Comprendre & corriger » et le quiz.",
  },
];

export default function OnboardingTour() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture localStorage après montage (évite un écart d'hydratation)
      if (!window.localStorage.getItem(KEY)) setOpen(true);
    } catch {
      /* stockage indisponible : on n'affiche pas la visite */
    }
  }, []);

  const close = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, SLIDES.length - 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const s = SLIDES[i];
  const last = i === SLIDES.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
        >
          <motion.div
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            className="card w-[520px] p-7 relative"
          >
            <button
              onClick={close}
              className="absolute top-4 right-4 text-[var(--muted)] hover:text-[var(--text)]"
              aria-label="Fermer la visite"
            >
              <X size={18} />
            </button>
            <AnimatePresence mode="wait">
              <motion.div
                key={i}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.15 }}
              >
                <div className="w-12 h-12 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center">
                  {s.icon}
                </div>
                <h2 id="tour-title" className="text-xl font-bold mt-4">
                  {s.title}
                </h2>
                <p className="text-[var(--muted)] mt-2 leading-relaxed">{s.text}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-7 flex items-center">
              <div className="flex gap-1.5">
                {SLIDES.map((_, n) => (
                  <span
                    key={n}
                    className={`h-1.5 rounded-full transition-all ${n === i ? "w-6 bg-[var(--accent)]" : "w-1.5 bg-[var(--border-2)]"}`}
                  />
                ))}
              </div>
              <div className="ml-auto flex items-center gap-2">
                {i > 0 && (
                  <button
                    onClick={() => setI(i - 1)}
                    className="inline-flex items-center gap-1 text-sm px-3 py-2 rounded-lg border border-[var(--border)] hover:border-[var(--accent)]"
                  >
                    <ArrowLeft size={14} /> Retour
                  </button>
                )}
                <button
                  autoFocus
                  onClick={() => (last ? close() : setI(i + 1))}
                  className="inline-flex items-center gap-1 text-sm font-semibold px-4 py-2 rounded-lg bg-[var(--accent)] text-slate-900 hover:brightness-110"
                >
                  {last ? "C'est parti" : "Suivant"} <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
