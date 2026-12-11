import type { Block, Host, HttpCode, LabDefinition, OutLine, Page, TargetState, LineKind } from "./types";

/* ------------------------------------------------------------------ */
/* Sorties terminal                                                    */
/* ------------------------------------------------------------------ */

export const line = (text: string, kind: LineKind = "out", delay?: number): OutLine => ({ text, kind, delay });
export const lines = (texts: string[], kind: LineKind = "out", delay?: number): OutLine[] =>
  texts.map((t) => line(t, kind, delay));

export const pad = (s: string | number, n: number) => String(s).padEnd(n, " ");
export const padStart = (s: string | number, n: number) => String(s).padStart(n, " ");

export function nmapDate(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())} CET`;
}

export function logDate(): string {
  const d = new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${months[d.getMonth()]}/${d.getFullYear()}:${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function syslogDate(): string {
  const d = new Date();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return `${months[d.getMonth()]} ${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Pseudo-aléatoire déterministe (pour des sorties stables d'un appel à l'autre). */
export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Réseau simulé                                                       */
/* ------------------------------------------------------------------ */

export const ATTACKER_IP = "10.0.0.66";

export function attackerIp(lab: LabDefinition): string {
  return lab.network?.hosts.find((h) => h.role === "attacker")?.ip ?? ATTACKER_IP;
}

export function originOf(state: TargetState, lab: LabDefinition): string {
  if (state.shell.kind === "ssh" || state.shell.kind === "webshell") return state.shell.host;
  return attackerIp(lab);
}

export function findHost(lab: LabDefinition, query: string | undefined): Host | undefined {
  if (!query || !lab.network) return undefined;
  const q = query.toLowerCase().replace(/^\w+:\/\//, "").replace(/[/:].*$/, "");
  return lab.network.hosts.find(
    (h) => h.ip === q || h.hostname.toLowerCase() === q || h.hostname.toLowerCase().split(".")[0] === q,
  );
}

/** Un hôte est-il joignable depuis `origin` ? */
export function isReachable(lab: LabDefinition, state: TargetState, host: Host, origin: string): boolean {
  if (host.ip === origin) return true;
  if (!host.reachableFrom) return true;
  if (state.defenses.includes("segmentation")) return false;
  return host.reachableFrom.includes(origin);
}

/** Résout une cible nmap : IP, nom d'hôte, CIDR (/24, /16) ou plage `10.0.0.1-50`. */
export function resolveTargets(lab: LabDefinition, spec: string): Host[] {
  const hosts = lab.network?.hosts.filter((h) => h.role !== "attacker" && h.role !== "internet") ?? [];
  const cidr = spec.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);
  if (cidr) {
    const bits = Number(cidr[5]);
    const octets = cidr.slice(1, 5).map(Number);
    const keep = Math.floor(bits / 8);
    const prefix = octets.slice(0, keep).join(".");
    return hosts.filter((h) => keep === 0 || h.ip.startsWith(prefix + "."));
  }
  const range = spec.match(/^(\d+\.\d+\.\d+)\.(\d+)-(\d+)$/);
  if (range) {
    const [, base, a, b] = range;
    return hosts.filter((h) => {
      if (!h.ip.startsWith(base + ".")) return false;
      const last = Number(h.ip.split(".")[3]);
      return last >= Number(a) && last <= Number(b);
    });
  }
  const one = findHost(lab, spec);
  return one ? [one] : [];
}

export function looksLikeIp(s: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(s);
}

/* ------------------------------------------------------------------ */
/* Pages web                                                           */
/* ------------------------------------------------------------------ */

const REASONS: Record<number, string> = {
  200: "OK",
  201: "Created",
  301: "Moved Permanently",
  302: "Found",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  500: "Internal Server Error",
  502: "Bad Gateway",
  503: "Service Unavailable",
};

export const reason = (code: number) => REASONS[code] ?? "";

export function errorPage(code: HttpCode, text?: string, theme?: Page["theme"]): Page {
  return {
    title: `${code} ${reason(code)}`,
    theme,
    blocks: [
      { type: "hero", title: `${code}`, subtitle: reason(code) },
      ...(text ? [{ type: "text", text, tone: "muted" } as Block] : []),
    ],
  };
}

const esc = (s: string) => s.replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Rendu HTML (texte) d'une page — c'est ce qu'affiche `curl`. */
export function pageToHtml(page: Page): string[] {
  const out: string[] = ["<!DOCTYPE html>", "<html>", `<head><title>${page.title}</title></head>`, "<body>"];
  if (page.nav?.length) {
    out.push("  <nav>" + page.nav.map((n) => `<a href="${n.href}">${n.label}</a>`).join(" ") + "</nav>");
  }
  for (const b of page.blocks) {
    switch (b.type) {
      case "hero":
        out.push(`  <h1>${b.title}</h1>`);
        if (b.subtitle) out.push(`  <p class="lead">${b.subtitle}</p>`);
        break;
      case "heading":
        out.push(`  <h2>${b.text}</h2>`);
        break;
      case "text":
        out.push(`  <p>${b.text}</p>`);
        break;
      case "alert":
        out.push(`  <div class="alert alert-${b.tone}"><strong>${b.title}</strong>${b.text ? " " + b.text : ""}</div>`);
        break;
      case "form":
        out.push(`  <form action="${b.action}" method="${(b.method ?? "POST").toLowerCase()}">`);
        for (const f of b.fields) {
          if (f.type === "textarea") out.push(`    <textarea name="${f.name}"></textarea>`);
          else if (f.type === "select")
            out.push(`    <select name="${f.name}">${(f.options ?? []).map((o) => `<option>${o}</option>`).join("")}</select>`);
          else
            out.push(
              `    <input type="${f.type ?? "text"}" name="${f.name}"${f.value !== undefined ? ` value="${f.value}"` : ""}>`,
            );
        }
        out.push(`    <button type="submit">${b.submit}</button>`, "  </form>");
        break;
      case "table":
        out.push("  <table>");
        out.push("    <tr>" + b.columns.map((c) => `<th>${c}</th>`).join("") + "</tr>");
        for (const r of b.rows) out.push("    <tr>" + r.map((c) => `<td>${c}</td>`).join("") + "</tr>");
        out.push("  </table>");
        break;
      case "code":
        out.push("  <pre>");
        out.push(...b.text.split("\n").map((l) => "  " + esc(l)));
        out.push("  </pre>");
        break;
      case "cards":
        for (const c of b.items) out.push(`  <div class="card"><h3>${c.title}</h3><p>${c.text}</p></div>`);
        break;
      case "links":
        out.push("  <ul>" + b.items.map((l) => `<li><a href="${l.href}">${l.label}</a></li>`).join("") + "</ul>");
        break;
      case "comments":
        for (const c of b.items) out.push(`  <div class="comment"><b>${c.author}</b> ${c.text}</div>`);
        break;
      case "profile":
        out.push(`  <div class="profile"><h3>${b.name}</h3>`);
        for (const f of b.fields) out.push(`    <p>${f.label}: ${f.value}</p>`);
        out.push("  </div>");
        break;
      case "stats":
        out.push("  " + b.items.map((s) => `<span>${s.label}: ${s.value}</span>`).join(" "));
        break;
      case "popup":
        out.push(`  <script>alert("${b.text}")</script>`);
        break;
      case "shell":
        out.push("  <pre>");
        out.push(...b.lines.map((l) => "  " + esc(l)));
        out.push("  </pre>");
        break;
    }
  }
  out.push("</body>", "</html>");
  return out;
}

/* ------------------------------------------------------------------ */
/* Encodage (JWT simulé)                                               */
/* ------------------------------------------------------------------ */

export function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(s: string): string | null {
  try {
    const norm = s.replace(/-/g, "+").replace(/_/g, "/");
    const padded = norm + "=".repeat((4 - (norm.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Signature SIMULÉE (hachage non cryptographique). Un vrai JWT utilise HMAC-SHA256 ;
 * ici on reste volontairement factice : le but est d'illustrer la logique de vérification.
 */
export function fakeSign(data: string, secret: string): string {
  const r = seeded(data + "::" + secret);
  let out = "";
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (let i = 0; i < 43; i++) out += alphabet[Math.floor(r() * 64)];
  return out;
}

export type DecodedJwt = { header: Record<string, unknown>; payload: Record<string, unknown>; signature: string };

export function decodeJwt(token: string): DecodedJwt | null {
  const parts = token.trim().split(".");
  if (parts.length < 2) return null;
  const h = b64urlDecode(parts[0]);
  const p = b64urlDecode(parts[1]);
  if (!h || !p) return null;
  try {
    return { header: JSON.parse(h), payload: JSON.parse(p), signature: parts[2] ?? "" };
  } catch {
    return null;
  }
}

export function encodeJwt(header: Record<string, unknown>, payload: Record<string, unknown>, secret?: string): string {
  const h = b64urlEncode(JSON.stringify(header));
  const p = b64urlEncode(JSON.stringify(payload));
  const sig = header.alg === "none" || !secret ? "" : fakeSign(`${h}.${p}`, secret);
  return `${h}.${p}.${sig}`;
}

/* ------------------------------------------------------------------ */
/* Divers                                                              */
/* ------------------------------------------------------------------ */

export function has(state: TargetState, flag: string): boolean {
  return state.flags.includes(flag);
}

export function defended(state: TargetState, ...ids: string[]): boolean {
  return ids.some((id) => state.defenses.includes(id));
}

export function wordlist(state: TargetState, name: string | undefined): string[] | null {
  if (!name) return null;
  const key = name.split("/").pop() ?? name;
  const content = state.files[key];
  if (content === undefined) return null;
  return content
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Tableau ASCII façon sqlmap / mysql. */
export function asciiTable(columns: string[], rows: string[][]): string[] {
  const widths = columns.map((c, i) => Math.max(c.length, ...rows.map((r) => String(r[i] ?? "").length)));
  const sep = "+" + widths.map((w) => "-".repeat(w + 2)).join("+") + "+";
  const fmt = (cells: string[]) => "| " + cells.map((c, i) => String(c ?? "").padEnd(widths[i])).join(" | ") + " |";
  return [sep, fmt(columns), sep, ...rows.map(fmt), sep];
}

/**
 * Récupère toutes les valeurs d'un flag répétable (`-H a -H b`), en relisant les jetons bruts
 * (le parseur ne conserve que la dernière occurrence).
 */
export function multiFlag(tokens: string[], ...names: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    for (const n of names) {
      const dash = n.length === 1 ? `-${n}` : `--${n}`;
      if (t === dash && i + 1 < tokens.length) {
        out.push(tokens[++i]);
        break;
      }
      if (t.startsWith(dash + "=")) {
        out.push(t.slice(dash.length + 1));
        break;
      }
    }
  }
  return out;
}

/** Texte « plat » d'une réponse (pour chercher une chaîne d'échec, calculer une taille…). */
export function responseText(res: { raw?: string; page: Page }): string {
  return res.raw ?? pageToHtml(res.page).join("\n");
}

export function fmtNum(n: number): string {
  return Math.round(n).toLocaleString("fr-FR");
}

export function nowTime(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
