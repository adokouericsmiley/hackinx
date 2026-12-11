import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getLab, getCatalogEntry } from "@/lib/labs";
import LabRunner from "@/components/LabRunner";

export default async function LabPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lab = getLab(slug);

  if (lab) return <LabRunner slug={slug} />;

  const entry = getCatalogEntry(slug);
  if (!entry) notFound();

  // Lab présent au catalogue mais pas encore implémenté.
  return (
    <div className="space-y-5">
      <Link href="/labs" className="text-sm text-[var(--muted)] hover:text-[var(--text)]">
        ← Catalogue
      </Link>
      <div className="card p-8">
        <h1 className="text-xl font-bold">{entry.title}</h1>
        <p className="text-[var(--muted)] mt-2">{entry.summary}</p>
        <div className="mt-5 flex items-start gap-2 text-sm bg-amber-400/10 border border-amber-400/30 rounded-lg px-4 py-3 text-amber-200">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            Ce lab est <strong>en préparation</strong>. Il suit le même patron déclaratif que les labs jouables
            (<Link href="/labs/ddos" className="underline">DDoS</Link>,{" "}
            <Link href="/labs/nmap-recon" className="underline">reconnaissance nmap</Link>) : une définition dans
            <code className="mono"> lib/labs/</code> et le moteur de simulation partagé s&apos;occupe du reste.
          </span>
        </div>
      </div>
    </div>
  );
}
