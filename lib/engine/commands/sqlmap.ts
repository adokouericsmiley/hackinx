/**
 * `sqlmap` SIMULÉ et volontairement abrégé : il « confirme » un point d'injection déclaré
 * par le lab (lab.sqli) et « extrait » la base FICTIVE (lab.database). Aucune requête réelle,
 * aucune sortie exhaustive de l'outil réel : juste l'essentiel pédagogique.
 */
import { flag } from "../commandParser";
import { asciiTable, line } from "../helpers";
import type { CommandSpec, Effect, OutLine } from "../types";

export const sqlmap: CommandSpec = {
  name: "sqlmap",
  summary: "détecte une injection SQL et extrait la base simulée",
  usage: [
    'sqlmap -u "<url>" --dbs            liste les bases',
    'sqlmap -u "<url>" --tables         liste les tables',
    'sqlmap -u "<url>" --dump           extrait les données',
  ],
  valueFlags: ["u", "url", "p", "data", "D", "T"],
  example: 'sqlmap -u "http://shop.hackinx.lab/produit?id=1" --dump',
  run: ({ parsed, lab, state }) => {
    const url = flag(parsed, "u", "url") ?? parsed.args[0];
    if (!url) return { lines: [line("usage : sqlmap -u <url> [--dbs|--tables|--dump]", "warn")] };
    const inj = (lab.sqli ?? [])[0];
    const db = lab.database;

    if (state.defenses.includes("parametrized") || !inj) {
      return {
        lines: [
          line("[*] test du paramètre…", "dim"),
          line("[-] le paramètre ne semble pas injectable (requête paramétrée)", "warn"),
          line("[*] aucune injection exploitable détectée.", "dim"),
        ],
        effects: state.defenses.includes("parametrized") ? [{ type: "flag", id: "defended" }] : [],
      };
    }

    const out: OutLine[] = [
      line(`[*] cible : ${url}`, "dim"),
      line(`[+] paramètre '${inj.param}' injectable — technique ${inj.technique}`, "ok"),
      line(`[+] SGBD : ${db?.dbms ?? "MySQL"}`, "ok"),
    ];
    const effects: Effect[] = [{ type: "flag", id: "sqli:detect" }];

    if (parsed.flags.dbs) out.push(line(""), line("bases disponibles :", "accent"), line(`  ${db?.name ?? "appdb"}`), line("  information_schema"));
    if (parsed.flags.tables && db) {
      out.push(line(""), line(`tables de ${db.name} :`, "accent"), ...db.tables.map((t) => line(`  ${t.name}`)));
    }
    if (parsed.flags.dump && db) {
      for (const t of db.tables) {
        out.push(line(""), line(`Table: ${t.name}`, "accent"), ...asciiTable(t.columns, t.rows).map((l) => line(l, "ok")));
        effects.push({ type: "loot", item: { id: `db-${t.name}`, title: `${db.name}.${t.name} (extrait)`, kind: "table", columns: t.columns, rows: t.rows } });
      }
      effects.push({ type: "flag", id: "sqli:dump" });
    }
    out.push(line(""), line("[*] terminé — données extraites de la base SIMULÉE du lab.", "dim"));
    return { lines: out, effects };
  },
};
