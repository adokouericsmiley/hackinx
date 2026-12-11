"use client";

import { useEffect, useState } from "react";
import { MonitorSmartphone, ShieldAlert } from "lucide-react";

/** L'application est conçue pour un grand écran (PC). En dessous, on invite à agrandir. */
const MIN_WIDTH = 1100;

export default function DesktopGuard({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Mesure de la largeur réelle après montage + abonnement au redimensionnement (API navigateur).
    const check = () => setOk(window.innerWidth >= MIN_WIDTH);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Avant le montage, on rend les enfants (évite tout décalage d'hydratation).
  if (!mounted || ok) return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center p-8 text-center">
      <div className="card p-10 max-w-md">
        <div className="flex justify-center">
          <MonitorSmartphone size={46} className="text-[var(--accent)]" />
        </div>
        <h1 className="text-xl font-bold mt-5 glow">HACKINX — écran trop petit</h1>
        <p className="text-[var(--muted)] mt-3 text-sm leading-relaxed">
          Cette plateforme repose sur un <strong className="text-[var(--text)]">écran partagé</strong> (terminal à
          gauche, cible à droite) et demande un <strong className="text-[var(--text)]">ordinateur avec un grand
          écran</strong> (largeur ≥ {MIN_WIDTH}px).
        </p>
        <p className="text-[var(--muted)] mt-3 text-sm">
          Ouvrez-la sur un PC, ou agrandissez la fenêtre de votre navigateur.
        </p>
        <div className="mt-6 flex items-start gap-2 text-xs text-amber-300/90 bg-amber-400/10 border border-amber-400/30 rounded-lg px-3 py-2 text-left">
          <ShieldAlert size={15} className="mt-0.5 shrink-0" />
          <span>Simulation pédagogique — aucune attaque réelle n&apos;est exécutée.</span>
        </div>
      </div>
    </div>
  );
}
