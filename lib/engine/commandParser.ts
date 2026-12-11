import type { ParsedCommand } from "./types";

/**
 * Découpe une ligne en jetons en respectant les guillemets simples/doubles
 * et l'échappement par antislash. Les guillemets d'ouverture/fermeture sont retirés.
 *
 *   tokenize(`curl -d "user=admin' -- " http://x`) → ["curl", "-d", "user=admin' -- ", "http://x"]
 */
export function tokenize(line: string): string[] {
  const tokens: string[] = [];
  let cur = "";
  let quote: '"' | "'" | null = null;
  let hasToken = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === "\\" && quote === '"' && i + 1 < line.length && (line[i + 1] === '"' || line[i + 1] === "\\")) {
        cur += line[++i];
      } else if (c === quote) {
        quote = null;
      } else {
        cur += c;
      }
      continue;
    }
    if (c === '"' || c === "'") {
      // Une apostrophe au milieu d'un mot non quoté (ex. admin'--) est conservée telle quelle
      // si aucune apostrophe fermante ne suit : comportement tolérant pour les débutants.
      if (c === "'" && line.indexOf("'", i + 1) === -1) {
        cur += c;
        hasToken = true;
        continue;
      }
      quote = c;
      hasToken = true;
      continue;
    }
    if (c === "\\" && i + 1 < line.length) {
      cur += line[++i];
      hasToken = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (hasToken) {
        tokens.push(cur);
        cur = "";
        hasToken = false;
      }
      continue;
    }
    cur += c;
    hasToken = true;
  }
  if (hasToken) tokens.push(cur);
  return tokens;
}

/** Préfixes ignorés (on ne simule pas les privilèges). */
const IGNORED_PREFIXES = new Set(["sudo"]);

/**
 * Analyse une ligne de commande.
 *
 * @param valueFlags flags qui consomment la valeur suivante (ex. ["p", "rps", "target"]).
 *   Les autres flags sont booléens, ce qui permet `nmap -sV 10.0.0.5` sans ambiguïté.
 *   La forme `--flag=valeur` est toujours acceptée.
 */
export function parseCommand(line: string, valueFlags: string[] = []): ParsedCommand {
  const raw = line.trim();
  let all = tokenize(raw);
  while (all.length && IGNORED_PREFIXES.has(all[0])) all = all.slice(1);

  // Redirection simple : `... > fichier`
  let redirect: string | undefined;
  const gt = all.indexOf(">");
  if (gt !== -1) {
    redirect = all[gt + 1];
    all = all.slice(0, gt);
  }

  const [cmd = "", ...tokens] = all;
  const args: string[] = [];
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(valueFlags);

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "--") {
      args.push(...tokens.slice(i + 1));
      break;
    }
    if (t.startsWith("-") && t.length > 1 && !/^-\d/.test(t)) {
      const name = t.replace(/^--?/, "");
      const eq = name.indexOf("=");
      if (eq !== -1) {
        flags[name.slice(0, eq)] = name.slice(eq + 1);
        continue;
      }
      if (takesValue.has(name) && i + 1 < tokens.length) {
        flags[name] = tokens[++i];
      } else {
        flags[name] = true;
      }
      continue;
    }
    args.push(t);
  }

  return { raw, cmd: cmd.toLowerCase(), args, flags, tokens, redirect };
}

/** Lit un flag sous plusieurs noms possibles (`-u` / `--url`). */
export function flag(parsed: ParsedCommand, ...names: string[]): string | undefined {
  for (const n of names) {
    const v = parsed.flags[n];
    if (typeof v === "string") return v;
  }
  return undefined;
}

export function hasFlag(parsed: ParsedCommand, ...names: string[]): boolean {
  return names.some((n) => n in parsed.flags);
}
