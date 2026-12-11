/**
 * Moteur de simulation : fonctions PURES qui font évoluer l'état de la cible.
 *
 *   ligne tapée ──► parseCommand ──► handler (registre) ──► { lignes, effets }
 *                                                           │
 *                         applyEffects(state, effets) ◄─────┘
 *
 * Rien ici n'accède au réseau ni au système : tout est calculé en mémoire.
 */
import { parseCommand } from "./commandParser";
import { findCommand } from "./commands";
import { errorPage, logDate, originOf } from "./helpers";
import { homeOf, runShell } from "./shell";
import type {
  CommandResult,
  Effect,
  HttpCode,
  HttpRequest,
  HttpResponse,
  LabDefinition,
  MetricPoint,
  OutLine,
  Page,
  RequestInit,
  TargetState,
  TargetStatus,
} from "./types";
import { DEFAULT_FILES } from "./wordlists";

let seq = 0;
export const nextId = () => ++seq;

const BLANK_PAGE: Page = { title: "about:blank", blocks: [] };

export const BASELINE = {
  cpu: 6,
  ram: 32,
  requestsPerSec: 40,
  latencyMs: 80,
  connections: 12,
};

/** Capacité du serveur simulé (requêtes/s qu'il absorbe sans broncher). */
export const SERVER_CAPACITY = 6000;
/** Nombre maximal de connexions simultanées (pool de workers). */
export const MAX_CONNECTIONS = 150;

/* ------------------------------------------------------------------ */
/* État initial                                                        */
/* ------------------------------------------------------------------ */

export function createInitialState(lab: LabDefinition): TargetState {
  const state: TargetState = {
    status: "online",
    ...BASELINE,
    httpCode: 200,
    discovered: [],
    flags: [],
    compromised: [],
    defenses: [],
    attack: { kind: null, rps: 0 },
    metrics: Array.from({ length: 40 }, (_, i) => ({
      t: i - 40,
      rps: BASELINE.requestsPerSec,
      cpu: BASELINE.cpu,
      latency: BASELINE.latencyMs,
      ram: BASELINE.ram,
    })),
    totalRequests: 0,
    blockedRequests: 0,
    shell: { kind: "local" },
    browser: { url: lab.startUrl ?? "", page: BLANK_PAGE, status: 200 },
    data: structuredClone(lab.initialData ?? {}),
    serverLog: [],
    packets: [],
    files: { ...DEFAULT_FILES, ...(lab.files ?? {}) },
    loot: [],
  };

  if (lab.server && lab.startUrl) {
    const res = makeRequest(lab, state, { url: lab.startUrl, via: "victim" }, { log: false });
    if (res) state.browser = { url: lab.startUrl, page: res.page, status: res.status };
  }
  return state;
}

/* ------------------------------------------------------------------ */
/* Effets                                                              */
/* ------------------------------------------------------------------ */

const uniq = (a: string[]) => Array.from(new Set(a));

export function applyEffect(state: TargetState, e: Effect): TargetState {
  switch (e.type) {
    case "discover":
      return { ...state, discovered: uniq([...state.discovered, ...e.keys]) };
    case "flag":
      return state.flags.includes(e.id) ? state : { ...state, flags: [...state.flags, e.id] };
    case "compromise":
      return state.compromised.includes(e.ip)
        ? state
        : { ...state, compromised: [...state.compromised, e.ip], status: "breached" };
    case "status":
      return { ...state, status: e.status };
    case "attack":
      return { ...state, attack: e.attack };
    case "shell":
      return { ...state, shell: e.shell };
    case "data":
      return { ...state, data: { ...state.data, ...e.patch } };
    case "browser":
      return {
        ...state,
        browser: { url: e.url, page: e.page, status: e.status ?? 200, fromCurl: e.fromCurl },
      };
    case "serverLog": {
      const added = e.lines.map((l) => ({ id: nextId(), text: l.text, tone: l.tone }));
      return { ...state, serverLog: [...state.serverLog, ...added].slice(-200) };
    }
    case "packets": {
      const added = e.packets.map((p) => ({ ...p, id: nextId() }));
      return { ...state, packets: [...state.packets, ...added].slice(-60) };
    }
    case "file":
      return { ...state, files: { ...state.files, [e.name]: e.content } };
    case "reveal":
      return { ...state, discovered: uniq([...state.discovered, ...e.ips.map((ip) => `host:${ip}`)]) };
    case "count":
      return {
        ...state,
        totalRequests: state.totalRequests + (e.total ?? 0),
        blockedRequests: state.blockedRequests + (e.blocked ?? 0),
      };
    case "defense": {
      const defenses = e.on
        ? uniq([...state.defenses, e.id])
        : state.defenses.filter((d) => d !== e.id);
      return { ...state, defenses, data: { ...state.data, defTicks: 0 } };
    }
    case "loot": {
      const loot = [...state.loot.filter((l) => l.id !== e.item.id), e.item];
      return { ...state, loot };
    }
    case "term":
      return state; // géré par le store (affichage terminal)
  }
}

export function applyEffects(state: TargetState, effects: Effect[] = []): TargetState {
  return effects.reduce(applyEffect, state);
}

/* ------------------------------------------------------------------ */
/* Requêtes HTTP simulées                                              */
/* ------------------------------------------------------------------ */

/** Décode une chaîne de requête sans transformer « + » en espace (payloads lisibles). */
export function parseQuery(search: string): Record<string, string> {
  const out: Record<string, string> = {};
  const q = search.replace(/^\?/, "");
  if (!q) return out;
  for (const part of q.split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const k = eq === -1 ? part : part.slice(0, eq);
    const v = eq === -1 ? "" : part.slice(eq + 1);
    out[safeDecode(k)] = safeDecode(v);
  }
  return out;
}

export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export function parseUrl(url: string): URL | null {
  try {
    const withScheme = /^[a-z]+:\/\//i.test(url) ? url : `http://${url}`;
    return new URL(withScheme);
  } catch {
    return null;
  }
}

export function servesHost(lab: LabDefinition, host: string): boolean {
  return (lab.webHosts ?? []).some((h) => h.toLowerCase() === host.toLowerCase());
}

/**
 * Envoie une requête au serveur simulé du lab. Retourne `null` si l'hôte ne répond pas.
 * Gère l'indisponibilité (DDoS) et ajoute une ligne au journal d'accès du serveur.
 */
export function makeRequest(
  lab: LabDefinition,
  state: TargetState,
  init: RequestInit,
  opts: { log?: boolean } = {},
): HttpResponse | null {
  const u = parseUrl(init.url);
  if (!u || !lab.server || !servesHost(lab, u.hostname)) return null;

  const body = init.body ?? {};
  const via = init.via ?? "browser";
  const cookie = via === "browser" && typeof state.data.browserCookie === "string" ? state.data.browserCookie : undefined;
  const req: HttpRequest = {
    method: init.method ?? (Object.keys(body).length || init.file ? "POST" : "GET"),
    url: u.href,
    path: safeDecode(u.pathname),
    query: parseQuery(u.search),
    body,
    headers: { host: u.host, ...(cookie ? { cookie } : {}), ...lowerKeys(init.headers ?? {}) },
    file: init.file,
    via,
  };

  let res: HttpResponse;
  if (state.status === "down") {
    res = {
      status: 503,
      page: errorPage(503, "Le serveur est saturé et ne peut plus répondre aux requêtes."),
    };
  } else {
    res = lab.server(req, state);
  }

  if (opts.log !== false) {
    const agent = req.via === "curl" ? "curl/8.5.0" : req.via === "victim" ? "Mozilla/5.0 (victime)" : "Mozilla/5.0";
    const from = req.via === "victim" ? "10.0.0.21" : originOf(state, lab);
    const qs = u.search ? safeDecode(u.search) : "";
    const tone = res.status >= 500 ? "danger" : res.status >= 400 ? "warning" : undefined;
    const logLine: Effect = {
      type: "serverLog",
      lines: [{ text: `${from} - - [${logDate()}] "${req.method} ${req.path}${qs} HTTP/1.1" ${res.status} "${agent}"`, tone }],
    };
    res = { ...res, effects: [logLine, { type: "count", total: 1 }, ...(res.effects ?? [])] };
  }
  return res;
}

function lowerKeys(h: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
}

/* ------------------------------------------------------------------ */
/* Exécution d'une commande                                            */
/* ------------------------------------------------------------------ */

/** Remplace `$(cat fichier)` par le contenu du fichier local (pratique pour les tokens). */
export function substitute(input: string, state: TargetState): string {
  return input.replace(/\$\(\s*cat\s+([^)\s]+)\s*\)/g, (_, name: string) => {
    const key = name.replace(/^~\//, "").replace(/^\.\//, "");
    return (state.files[key] ?? "").trim();
  });
}

/** Commandes qui restent gérées par HACKINX même dans une session distante. */
const SHELL_KEEP = new Set(["exit", "logout", "clear", "reset", "help", "hint", "objectifs", "objectives", "status", "ssh", "nmap", "ping", "scp", "defense", "defend"]);

export function executeCommand(rawInput: string, state: TargetState, lab: LabDefinition): CommandResult {
  const input = substitute(rawInput, state);
  const firstWord = input.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const name = firstWord === "sudo" ? (input.trim().split(/\s+/)[1] ?? "").toLowerCase() : firstWord;
  if (!name) return { lines: [] };

  // Session distante (ssh / webshell) : la plupart des commandes passent par le shell virtuel.
  if ((state.shell.kind === "ssh" || state.shell.kind === "webshell") && !SHELL_KEEP.has(name)) {
    return runRemoteShell(input, state, lab);
  }

  const spec = findCommand(name, lab, state);
  if (!spec) {
    const where = state.shell.kind === "msf" ? "msf6" : "bash";
    return {
      lines: [
        { text: `${where}: ${name}: commande introuvable`, kind: "err" },
        { text: "Tapez 'help' pour la liste des commandes disponibles dans ce lab.", kind: "dim" },
      ],
    };
  }

  const parsed = parseCommand(input, spec.valueFlags);
  const origin = originOf(state, lab);
  try {
    return spec.run({
      parsed,
      state,
      lab,
      origin,
      request: (init) => makeRequest(lab, state, init),
    });
  } catch (err) {
    return { lines: [{ text: `erreur interne de simulation : ${(err as Error).message}`, kind: "err" }] };
  }
}

/** Exécute une commande dans la session distante active (shell virtuel). */
function runRemoteShell(input: string, state: TargetState, lab: LabDefinition): CommandResult {
  const shell = state.shell;
  if (shell.kind !== "ssh" && shell.kind !== "webshell") return { lines: [] };
  const fs = (state.data.remoteFs as Record<string, string>) ?? {};
  const ips = (state.data.remoteIps as string[]) ?? [shell.host];
  const env = { fs, user: shell.user, host: shell.host, cwd: shell.cwd ?? homeOf(shell.user), ips };
  const res = runShell(input, env);
  const lines: OutLine[] = res.out.map((t) => ({ text: t, kind: "out" as const }));
  const effects: Effect[] = [];

  if (res.cwd) effects.push({ type: "shell", shell: { ...shell, cwd: res.cwd } });
  for (const p of res.read) effects.push({ type: "flag", id: `read:${p}` }, { type: "discover", keys: [`file:${p}`] });
  for (const c of res.ran) if (["id", "whoami", "uname", "ip", "ifconfig"].includes(c)) effects.push({ type: "flag", id: `ran:${c}` });
  if (res.reverse) {
    lines.push({ text: `connexion sortante simulée vers ${res.reverse.ip}:${res.reverse.port}`, kind: "dim" });
    effects.push({ type: "flag", id: "reverse-shell" });
  }
  return { lines, effects };
}

export { completedSteps, currentStep, isLabComplete, newlyCompleted } from "./objectives";

/* ------------------------------------------------------------------ */
/* Boucle temps réel (DDoS, slowloris, trafic)                         */
/* ------------------------------------------------------------------ */

const approach = (cur: number, target: number, k: number) => cur + (target - cur) * k;
const jitter = (n: number, pct = 0.06) => n * (1 + (Math.random() * 2 - 1) * pct);

function statusFrom(load: number, connections: number): TargetStatus {
  if (load >= 1.5 || connections >= MAX_CONNECTIONS) return "down";
  if (load >= 0.65 || connections >= MAX_CONNECTIONS * 0.7) return "degraded";
  return "online";
}

/**
 * Fait avancer la simulation d'un pas (500 ms). Retourne le nouvel état et les effets
 * produits (flags gagnés, lignes de journal…) pour que le store puisse les afficher.
 */
export function tickState(state: TargetState, lab: LabDefinition): { state: TargetState; effects: Effect[] } {
  const effects: Effect[] = [];
  const { attack } = state;
  let { cpu, ram, requestsPerSec: rps, latencyMs: latency, connections } = state;
  let blocked = 0;

  const loadMetrics = lab.panels.includes("gauges") || lab.panels.includes("traffic");

  if (loadMetrics) {
    if (attack.kind === "ddos") {
      const mitigated = state.defenses.includes("rate-limit") || state.defenses.includes("cdn");
      if (mitigated) {
        const filtered = attack.rps * 0.985;
        blocked = filtered * 0.5;
        rps = approach(rps, BASELINE.requestsPerSec + attack.rps * 0.015, 0.4);
      } else {
        rps = approach(rps, attack.rps, 0.35);
      }
      const load = rps / SERVER_CAPACITY;
      cpu = approach(cpu, Math.min(100, BASELINE.cpu + load * 70), 0.3);
      ram = approach(ram, Math.min(97, BASELINE.ram + load * 40), 0.2);
      latency = approach(latency, Math.min(30000, BASELINE.latencyMs * (1 + load * load * 25)), 0.35);
      connections = approach(connections, Math.min(MAX_CONNECTIONS * 0.9, 12 + load * 60), 0.3);
    } else if (attack.kind === "slowloris") {
      const mitigated = state.defenses.includes("conn-timeout");
      const target = mitigated ? 30 : Math.min(MAX_CONNECTIONS, attack.rps);
      connections = approach(connections, target, mitigated ? 0.5 : 0.18);
      if (connections > MAX_CONNECTIONS - 1.5) connections = MAX_CONNECTIONS;
      rps = approach(rps, BASELINE.requestsPerSec + 20, 0.3);
      cpu = approach(cpu, BASELINE.cpu + 4, 0.3);
      ram = approach(ram, BASELINE.ram + (connections / MAX_CONNECTIONS) * 20, 0.2);
      latency = approach(latency, connections >= MAX_CONNECTIONS ? 30000 : BASELINE.latencyMs + connections * 12, 0.3);
      if (mitigated) blocked = Math.max(0, attack.rps - 30) * 0.5;
    } else {
      rps = approach(rps, BASELINE.requestsPerSec, 0.35);
      cpu = approach(cpu, BASELINE.cpu, 0.22);
      ram = approach(ram, BASELINE.ram, 0.15);
      latency = approach(latency, BASELINE.latencyMs, 0.35);
      connections = approach(connections, BASELINE.connections, 0.3);
    }
  }

  const load = rps / SERVER_CAPACITY;
  const status: TargetStatus =
    loadMetrics && state.status !== "breached" && state.status !== "defaced"
      ? statusFrom(load, Math.round(connections))
      : state.status;
  const httpCode: HttpCode = status === "down" ? 503 : 200;

  const point: MetricPoint = {
    t: (state.metrics.at(-1)?.t ?? 0) + 1,
    rps: Math.round(jitter(rps)),
    cpu: Math.min(100, Math.round(jitter(cpu, 0.03))),
    latency: Math.round(jitter(latency, 0.05)),
    ram: Math.round(ram),
  };

  let next: TargetState = {
    ...state,
    cpu,
    ram,
    requestsPerSec: Math.round(rps),
    latencyMs: Math.round(latency),
    connections: Math.round(connections),
    status,
    httpCode,
    metrics: loadMetrics ? [...state.metrics.slice(-79), point] : state.metrics,
    totalRequests: state.totalRequests + (loadMetrics && attack.kind ? Math.round(rps / 2) : 0),
    blockedRequests: state.blockedRequests + Math.round(blocked),
  };

  if (loadMetrics) {
    // Objectifs liés à l'état de la cible
    if (attack.kind === "ddos" && (status === "degraded" || status === "down")) effects.push({ type: "flag", id: "ddos:degraded" });
    if (attack.kind === "ddos" && status === "down") effects.push({ type: "flag", id: "ddos:down" });
    if (attack.kind === "slowloris" && status === "down") effects.push({ type: "flag", id: "slowloris:down" });
    if (!attack.kind && status === "online" && state.data.wasDown === true && cpu < 15 && connections < 40) {
      const last = typeof state.data.lastAttack === "string" ? state.data.lastAttack : "ddos";
      effects.push(
        { type: "flag", id: `${last}:recovered` },
        { type: "data", patch: { wasDown: false } },
        { type: "serverLog", lines: [{ text: `[notice] charge revenue à la normale — service rétabli`, tone: "success" }] },
      );
    }
    if (status === "down" && state.status !== "down") {
      effects.push(
        { type: "data", patch: { wasDown: true } },
        { type: "serverLog", lines: [{ text: `[error] worker_connections are not enough — upstream timed out (110)`, tone: "danger" }] },
      );
    }
    if (status === "degraded" && state.status === "online") {
      effects.push({ type: "serverLog", lines: [{ text: `[warn] high load: ${Math.round(rps)} req/s, latence ${Math.round(latency)} ms`, tone: "warning" }] });
    }
    const mitigating =
      (attack.kind === "ddos" && (state.defenses.includes("rate-limit") || state.defenses.includes("cdn"))) ||
      (attack.kind === "slowloris" && state.defenses.includes("conn-timeout"));
    if (mitigating && status === "online") {
      const ticks = (Number(state.data.defTicks) || 0) + 1;
      effects.push({ type: "data", patch: { defTicks: ticks } });
      if (ticks === 6) {
        effects.push(
          { type: "flag", id: "defended" },
          { type: "serverLog", lines: [{ text: `[shield] attaque absorbée — trafic malveillant filtré, service nominal`, tone: "success" }] },
        );
      }
    }
  }

  if (lab.onTick) effects.push(...lab.onTick(next));
  next = applyEffects(next, effects);
  return { state: next, effects };
}
