import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, TerminalSquare, GraduationCap, Home } from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import DesktopGuard from "@/components/DesktopGuard";

export const metadata: Metadata = {
  title: "HACKINX — Simulateur de cybersécurité",
  description:
    "Plateforme pédagogique : pratiquez les failles web et infra dans des simulations 100 % locales et sûres.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="antialiased">
        <DesktopGuard>
          <header className="border-b border-[var(--border)] bg-[var(--panel)]/70 backdrop-blur sticky top-0 z-40">
            <nav className="max-w-[1500px] mx-auto flex items-center gap-6 px-6 h-14">
              <Link href="/" className="flex items-center gap-2 font-bold tracking-wide">
                <ShieldAlert size={20} className="text-[var(--accent)]" />
                <span className="glow">HACKINX</span>
              </Link>
              <div className="flex items-center gap-5 text-sm text-[var(--muted)] ml-4">
                <NavLink href="/" icon={<Home size={15} />} label="Accueil" />
                <NavLink href="/labs" icon={<TerminalSquare size={15} />} label="Labs" />
                <NavLink href="/quiz" icon={<GraduationCap size={15} />} label="Quiz" />
              </div>
              <span className="ml-auto text-xs text-[var(--muted)] flex items-center gap-1.5">
                <span className="dot bg-[var(--accent-2)]" /> Environnement simulé — 100 % local
              </span>
            </nav>
          </header>
          <main className="max-w-[1500px] mx-auto px-6 py-8">{children}</main>
          <footer className="max-w-[1500px] mx-auto px-6 py-8 text-xs text-[var(--muted)] border-t border-[var(--border)] mt-10">
            HACKINX — simulateur pédagogique de cybersécurité. Aucune attaque réelle. À pratiquer uniquement sur des systèmes autorisés.
          </footer>
        </DesktopGuard>
      </body>
    </html>
  );
}

function NavLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href} className="hover:text-[var(--text)] flex items-center gap-1.5 transition-colors">
      {icon} {label}
    </Link>
  );
}
