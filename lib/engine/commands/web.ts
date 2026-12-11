/**
 * Commandes WEB simulées : `curl` (client HTTP vers la cible FICTIVE du lab) et `open`
 * (navigation dans le panneau navigateur). Aucune requête réseau réelle : tout passe par
 * `ctx.request()`, qui appelle la fonction `server()` déclarée par le lab.
 */
import { flag } from "../commandParser";
import { line, multiFlag, pageToHtml, reason, responseText } from "../helpers";
import { parseQuery, parseUrl, servesHost } from "../simulationEngine";
import type { CommandSpec, Effect, HttpResponse, OutLine, RequestInit } from "../types";

function parseHeaderList(list: string[]): Record<string, string> {
  const h: Record<string, string> = {};
  for (const item of list) {
    const i = item.indexOf(":");
    if (i > 0) h[item.slice(0, i).trim().toLowerCase()] = item.slice(i + 1).trim();
  }
  return h;
}

/** En-têtes de réponse affichés avec `-i` / `-I`. */
function headerLines(res: HttpResponse): string[] {
  const isJson = !!res.raw && /^\s*[[{]/.test(res.raw);
  const base: Record<string, string> = {
    Server: "nginx/1.24.0",
    "Content-Type": isJson ? "application/json; charset=UTF-8" : "text/html; charset=UTF-8",
    ...(res.headers ?? {}),
  };
  return [`HTTP/1.1 ${res.status} ${reason(res.status)}`, ...Object.entries(base).map(([k, v]) => `${k}: ${v}`)];
}

function bodyLines(res: HttpResponse): string[] {
  return (res.raw ?? pageToHtml(res.page).join("\n")).split("\n");
}

export const curl: CommandSpec = {
  name: "curl",
  summary: "envoie une requête HTTP à la cible simulée",
  usage: [
    "curl <url>                               requête GET",
    "curl -i <url>                            réponse + en-têtes",
    "curl -I <url>                            en-têtes seuls (HEAD)",
    'curl -d "a=1&b=2" <url>                  requête POST (formulaire)',
    'curl -H "Nom: valeur" <url>              ajoute un en-tête',
    'curl -b "session=abc" <url>              envoie un cookie',
    'curl -F "file=@fichier" <url>            envoie un fichier (upload)',
  ],
  valueFlags: ["X", "request", "d", "data", "data-raw", "H", "header", "b", "cookie", "F", "form", "A", "user-agent", "u", "user", "o", "output", "e", "referer"],
  example: 'curl "http://shop.hackinx.lab/?id=1"',
  run: (ctx) => {
    const { parsed } = ctx;
    const url = parsed.args.find((a) => !a.startsWith("-"));
    if (!url) return { lines: [line("curl: try 'help curl' for more information", "err")] };

    const u = parseUrl(url);
    if (!u || !servesHost(ctx.lab, u.hostname)) {
      return {
        lines: [line(`curl: (6) Could not resolve host: ${u?.hostname ?? url}`, "err"), line("(dans ce lab, seule la cible du briefing répond)", "dim")],
      };
    }

    const data = multiFlag(parsed.tokens, "d", "data", "data-raw");
    const forms = multiFlag(parsed.tokens, "F", "form");
    const headers = parseHeaderList(multiFlag(parsed.tokens, "H", "header"));
    const cookie = flag(parsed, "b", "cookie");
    if (cookie) headers.cookie = headers.cookie ? `${headers.cookie}; ${cookie}` : cookie;
    const ua = flag(parsed, "A", "user-agent");
    if (ua) headers["user-agent"] = ua;
    const referer = flag(parsed, "e", "referer");
    if (referer) headers.referer = referer;

    const headOnly = "I" in parsed.flags || "head" in parsed.flags;
    const showHeaders = headOnly || "i" in parsed.flags || "include" in parsed.flags;
    const method = (flag(parsed, "X", "request") ?? (data.length || forms.length ? "POST" : "GET")).toUpperCase() as "GET" | "POST";

    const body: Record<string, string> = data.length ? parseQuery(data.join("&")) : {};
    let file: RequestInit["file"];
    for (const f of forms) {
      const eq = f.indexOf("=");
      if (eq === -1) continue;
      const field = f.slice(0, eq);
      const value = f.slice(eq + 1);
      if (value.startsWith("@")) {
        const name = value.slice(1).split(";")[0];
        const key = name.replace(/^~\//, "").replace(/^\.\//, "");
        const content = ctx.state.files[key] ?? "";
        file = { field, name: name.split("/").pop() ?? name, content, contentType: contentTypeOf(name) };
      } else {
        body[field] = value;
      }
    }

    const res = ctx.request({ url: u.href, method, body, headers, file, via: "curl" });
    if (!res) return { lines: [line(`curl: (7) Failed to connect to ${u.hostname}`, "err")] };

    const out: OutLine[] = [];
    if (showHeaders) {
      out.push(...headerLines(res).map((l) => line(l, "dim")));
      if (!headOnly) out.push(line(""));
    }
    if (!headOnly) {
      const tone = res.status >= 500 ? "err" : res.status >= 400 ? "warn" : "out";
      out.push(...bodyLines(res).map((l) => line(l, tone)));
    }

    const effects: Effect[] = [...(res.effects ?? [])];
    if (res.showInBrowser) effects.push({ type: "browser", url: u.href, page: res.page, status: res.status, fromCurl: true });
    return { lines: out, effects };
  },
};

const CONTENT_TYPES: Record<string, string> = {
  php: "application/x-php",
  phtml: "application/x-php",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  txt: "text/plain",
  html: "text/html",
};

export function contentTypeOf(name: string): string {
  return CONTENT_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

/** Navigue dans le panneau navigateur simulé (comme cliquer sur un lien). */
export const open: CommandSpec = {
  name: "open",
  aliases: ["browse", "firefox"],
  summary: "ouvre une URL dans le navigateur simulé (panneau de droite)",
  usage: ["open <url>"],
  example: "open http://shop.hackinx.lab/admin",
  run: (ctx) => {
    const url = ctx.parsed.args[0];
    if (!url) return { lines: [line("usage : open <url>", "warn")] };
    const u = parseUrl(url);
    if (!u || !servesHost(ctx.lab, u.hostname)) return { lines: [line(`open: hôte inconnu ${url}`, "err")] };
    const res = ctx.request({ url: u.href, via: "browser" });
    if (!res) return { lines: [line(`open: ${u.hostname} ne répond pas`, "err")] };
    return {
      lines: [line(`→ ${u.href} (${res.status} ${reason(res.status)})`, "dim")],
      effects: [{ type: "browser", url: u.href, page: res.page, status: res.status }, ...(res.effects ?? [])],
    };
  },
};

export { responseText };
export const WEB: CommandSpec[] = [curl, open];
