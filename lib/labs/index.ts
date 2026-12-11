import type { LabCategory, LabDefinition, Difficulty } from "../engine/types";
import { ddosLab } from "./ddos";
import { idorLab } from "./idor";
import { nmapLab } from "./nmap-recon";
import { jwtLab } from "./jwt";
import { xssLab } from "./xss";
import { sqlInjectionLab } from "./sql-injection";
import { sshBruteLab } from "./ssh-bruteforce";
import { mitmLab } from "./mitm-arp";
import { pivotLab } from "./pivot";
import { ssrfLab } from "./ssrf";

/** Labs entièrement jouables dans cette version. */
export const LAB_DEFINITIONS: LabDefinition[] = [ddosLab, nmapLab, sqlInjectionLab, idorLab, ssrfLab, jwtLab, xssLab, sshBruteLab, pivotLab, mitmLab];

const BY_SLUG = new Map(LAB_DEFINITIONS.map((l) => [l.slug, l]));

export function getLab(slug: string): LabDefinition | undefined {
  return BY_SLUG.get(slug);
}

/* ------------------------------------------------------------------ */
/* Catalogue (cartes de la page /labs)                                 */
/* ------------------------------------------------------------------ */

export type CatalogEntry = {
  slug: string;
  title: string;
  category: LabCategory;
  difficulty: Difficulty;
  summary: string;
  duration: number;
  tags: string[];
  ready: boolean;
};

function fromDefinition(l: LabDefinition): CatalogEntry {
  return {
    slug: l.slug,
    title: l.title,
    category: l.category,
    difficulty: l.difficulty,
    summary: l.summary,
    duration: l.duration,
    tags: l.tags,
    ready: true,
  };
}

export const CATALOG: CatalogEntry[] = LAB_DEFINITIONS.map(fromDefinition);

export const getCatalogEntry = (slug: string) => CATALOG.find((e) => e.slug === slug);

/* ------------------------------------------------------------------ */
/* Parcours guidé : ordre recommandé (du plus simple au plus avancé)   */
/* ------------------------------------------------------------------ */

export type PathStage = { title: string; goal: string; slugs: string[] };

export const LEARNING_PATH: PathStage[] = [
  { title: "1. Observer", goal: "Cartographier une cible avant d'agir.", slugs: ["nmap-recon"] },
  { title: "2. Premières attaques", goal: "Voir l'impact d'une attaque et de sa défense.", slugs: ["ddos", "sql-injection", "xss"] },
  { title: "3. Accès & contrôle", goal: "Contourner l'authentification et les autorisations.", slugs: ["ssh-bruteforce", "idor", "ssrf"] },
  { title: "4. Expert", goal: "Enchaîner les techniques comme un pentesteur.", slugs: ["jwt", "mitm-arp", "pivot"] },
];

export const PATH_ORDER: string[] = LEARNING_PATH.flatMap((s) => s.slugs);

/** Prochain lab recommandé non terminé (dans l'ordre du parcours), après `after` si fourni. */
export function getNextLab(done: string[], after?: string): CatalogEntry | undefined {
  const start = after ? PATH_ORDER.indexOf(after) + 1 : 0;
  const rotated = [...PATH_ORDER.slice(start), ...PATH_ORDER.slice(0, start)];
  const slug = rotated.find((s) => s !== after && !done.includes(s));
  return slug ? getCatalogEntry(slug) : undefined;
}
