import { ShieldAlert } from "lucide-react";

export default function EthicsBanner() {
  return (
    <div className="flex items-start gap-2 text-xs text-amber-300/90 bg-amber-400/10 border border-amber-400/30 rounded-lg px-3 py-2">
      <ShieldAlert size={15} className="mt-0.5 shrink-0" />
      <p>
        Simulation à but <strong>pédagogique</strong>. Aucune attaque réelle n&apos;est
        exécutée : tout se passe localement dans cette page. Ne reproduisez ces techniques
        que sur des systèmes dont vous êtes propriétaire ou explicitement autorisé.
      </p>
    </div>
  );
}
