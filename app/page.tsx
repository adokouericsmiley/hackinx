import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Bug, GraduationCap, Network, TerminalSquare, Zap, ShieldCheck } from "lucide-react";
import EthicsBanner from "@/components/EthicsBanner";
import LearningPath from "@/components/LearningPath";

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden card px-10 py-12">
        <div className="absolute inset-0 grid-bg" />
        <div className="absolute inset-0 scanline" />
        <div className="relative grid grid-cols-[1.15fr_0.85fr] gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--accent)] border border-[var(--accent)]/30 bg-[var(--accent)]/10 rounded-full px-3 py-1">
              <Zap size={13} /> Apprendre la cybersécurité en pratiquant
            </span>
            <h1 className="text-6xl font-black glow mt-5">HACKINX</h1>
            <p className="mt-4 text-lg text-[var(--muted)] max-w-xl leading-relaxed">
              Tapez de vraies commandes d&apos;attaque dans un terminal et voyez, à côté, la cible réagir en direct —
              site qui tombe, base qui fuit, réseau qui se dévoile. Le tout dans un bac à sable{" "}
              <strong className="text-[var(--text)]">100 % local et sûr</strong>.
            </p>
            <div className="mt-8 flex items-center gap-3">
              <Link
                href="/labs/nmap-recon"
                className="inline-flex items-center gap-2 bg-[var(--accent)] text-slate-900 font-semibold px-6 py-3 rounded-lg hover:brightness-110"
              >
                Commencer le parcours <ArrowRight size={17} />
              </Link>
              <Link href="/labs/ddos" className="inline-flex items-center gap-2 border border-[var(--border-2)] px-6 py-3 rounded-lg hover:border-[var(--accent)]">
                Démo : faire tomber un site
              </Link>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-3 rounded-2xl bg-gradient-to-tr from-[var(--accent)]/20 via-transparent to-[var(--accent-3)]/20 blur-xl" />
            <div className="relative rounded-2xl overflow-hidden border border-[var(--border-2)] shadow-2xl">
              <Image
                src="/hacker-portrait.png"
                alt="Portrait stylisé d'un hacker masqué — illustration"
                width={1212}
                height={1298}
                priority
                className="w-full h-[360px] object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg)] via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <p className="text-xs text-[var(--muted)] mono">« Connais ton adversaire pour mieux te défendre. »</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <EthicsBanner />

      <LearningPath />

      {/* Parcours */}
      <section className="grid grid-cols-3 gap-5">
        <Card icon={<Bug className="text-[var(--accent)]" />} title="Failles Web" text="Injection SQL, XSS, CSRF, SSRF, IDOR, JWT… l'OWASP Top 10 en pratique, avec les contre-mesures." href="/labs" />
        <Card icon={<Network className="text-[var(--accent)]" />} title="Pentest Infra" text="Reconnaissance, brute force, déni de service, mouvement latéral sur une infrastructure simulée." href="/labs" />
        <Card icon={<GraduationCap className="text-[var(--accent)]" />} title="Quiz" text="Validez vos réflexes défensifs après chaque catégorie, avec explications et références OWASP." href="/quiz" />
      </section>

      {/* Fonctionnement */}
      <section className="grid grid-cols-2 gap-5">
        <div className="card p-7">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <TerminalSquare size={20} className="text-[var(--accent)]" /> Comment ça marche
          </h2>
          <ol className="mt-4 space-y-3 text-[var(--muted)]">
            <Step n={1} text="Choisissez un lab (web ou infra) dans le catalogue." />
            <Step n={2} text="Le coach affiche l'étape en cours, un indice si besoin, et peut pré-remplir la commande." />
            <Step n={3} text="Tapez-la dans le terminal (à gauche) : la cible réagit en direct à droite." />
            <Step n={4} text="À la fin, activez la contre-mesure, comprenez la faille, puis passez au quiz." />
          </ol>
        </div>
        <div className="card p-7 relative overflow-hidden">
          <div className="flex items-start gap-5">
            <div className="flex-1">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <ShieldCheck size={20} className="text-[var(--accent-2)]" /> Un cadre strictement pédagogique
              </h2>
              <ul className="mt-4 space-y-3 text-[var(--muted)] text-sm">
                <li>▸ Aucune commande réelle n&apos;est exécutée, aucun paquet ne quitte la page.</li>
                <li>▸ Chaque « attaque » agit sur une cible <strong className="text-[var(--text)]">simulée</strong>, comme un simulateur de vol.</li>
                <li>▸ Chaque lab offensif se termine par ses <strong className="text-[var(--text)]">contre-mesures</strong>.</li>
                <li>▸ À pratiquer uniquement sur des systèmes dont vous êtes autorisé à disposer.</li>
              </ul>
            </div>
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-full bg-[var(--accent)]/25 blur-2xl" />
              <Image
                src="/cyber-guardian.png"
                alt="Gardien cyber brandissant un bouclier — illustration"
                width={1212}
                height={1297}
                className="relative w-36 h-36 object-contain drop-shadow-[0_0_18px_rgba(34,211,238,0.35)]"
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <li className="flex gap-3">
      <span className="w-6 h-6 rounded-lg bg-[var(--accent)]/15 text-[var(--accent)] text-sm font-bold flex items-center justify-center shrink-0">
        {n}
      </span>
      <span>{text}</span>
    </li>
  );
}

function Card({ icon, title, text, href }: { icon: React.ReactNode; title: string; text: string; href: string }) {
  return (
    <Link href={href} className="card p-6 hover:border-[var(--accent)] transition-colors block group">
      <div className="flex items-center gap-2 font-semibold text-lg">
        {icon}
        {title}
      </div>
      <p className="mt-2 text-sm text-[var(--muted)]">{text}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm text-[var(--accent)] opacity-0 group-hover:opacity-100 transition-opacity">
        Explorer <ArrowRight size={14} />
      </span>
    </Link>
  );
}
