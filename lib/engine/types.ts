/**
 * Types du moteur de simulation HACKINX.
 *
 * Tout ce qui est décrit ici est FICTIF : hôtes, services, bases de données et
 * réponses HTTP n'existent que dans la mémoire de la page. Aucune commande n'est
 * réellement exécutée et aucune requête réseau ne quitte le navigateur.
 */

/* ------------------------------------------------------------------ */
/* Terminal                                                            */
/* ------------------------------------------------------------------ */

export type LineKind = "in" | "out" | "ok" | "warn" | "err" | "sys" | "dim" | "accent" | "success";

/** Une ligne à afficher dans le terminal. `delay` = pause (ms) avant affichage. */
export type OutLine = {
  text: string;
  kind?: LineKind;
  delay?: number;
};

export type LogLine = {
  id: number;
  text: string;
  kind: LineKind;
};

/* ------------------------------------------------------------------ */
/* Parseur                                                             */
/* ------------------------------------------------------------------ */

export type ParsedCommand = {
  raw: string;
  cmd: string;
  /** Arguments positionnels (hors flags). */
  args: string[];
  /** Flags : `--rps 500` → { rps: "500" }, `-sV` → { sV: true }. */
  flags: Record<string, string | true>;
  /** Tous les jetons après la commande, dans l'ordre. */
  tokens: string[];
  /** Redirection simple `> fichier` éventuelle. */
  redirect?: string;
};

/* ------------------------------------------------------------------ */
/* Environnement simulé                                                */
/* ------------------------------------------------------------------ */

export type Port = {
  port: number;
  proto?: "tcp" | "udp";
  service: string;
  version: string;
  state?: "open" | "filtered" | "closed";
  /** Bannière renvoyée à la connexion (nc). */
  banner?: string;
  /** Vulnérabilité connue (nmap --script vuln, msfconsole). */
  vuln?: { id: string; title: string; module?: string };
};

export type HostRole =
  | "attacker"
  | "router"
  | "firewall"
  | "web"
  | "db"
  | "mail"
  | "dc"
  | "file"
  | "workstation"
  | "switch"
  | "cloud"
  | "internet";

export type Host = {
  ip: string;
  hostname: string;
  role: HostRole;
  os: string;
  segment: string;
  ports: Port[];
  mac?: string;
  /** Identifiants faibles éventuels (utilisés par hydra / ssh). */
  creds?: { service: "ssh" | "http" | "ftp"; user: string; password: string }[];
  /** Fichiers lisibles une fois connecté (ssh). */
  files?: Record<string, string>;
  /** Hôte visible directement depuis la machine de l'attaquant ? */
  reachableFrom?: string[];
  /** Adresses supplémentaires (hôte à cheval sur deux segments : pivot). */
  extraIps?: string[];
  /** Position (0..100) dans le schéma réseau. */
  x: number;
  y: number;
  /** Masqué tant que l'hôte n'est pas découvert. */
  hidden?: boolean;
};

export type Link = { from: string; to: string };

export type Segment = { id: string; label: string; cidr: string; x: number; y: number; w: number; h: number };

export type Network = {
  hosts: Host[];
  links: Link[];
  segments: Segment[];
};

export type DbTable = { name: string; columns: string[]; rows: string[][] };
export type Database = { name: string; dbms: string; tables: DbTable[] };

/* ------------------------------------------------------------------ */
/* Pages web simulées (rendu déclaratif)                               */
/* ------------------------------------------------------------------ */

export type Field = {
  name: string;
  label: string;
  type?: "text" | "password" | "textarea" | "file" | "select" | "hidden" | "number";
  placeholder?: string;
  value?: string;
  options?: string[];
};

export type Tone = "info" | "success" | "warning" | "danger" | "muted";

export type Block =
  | { type: "hero"; title: string; subtitle?: string }
  | { type: "heading"; text: string }
  | { type: "text"; text: string; tone?: Tone }
  | { type: "alert"; tone: Tone; title: string; text?: string }
  | {
      type: "form";
      action: string;
      method?: "GET" | "POST";
      fields: Field[];
      submit: string;
      note?: string;
    }
  | { type: "table"; columns: string[]; rows: string[][]; leak?: boolean; caption?: string }
  | { type: "code"; text: string; title?: string }
  | { type: "cards"; items: { title: string; text: string; badge?: string }[] }
  | { type: "links"; items: { label: string; href: string }[] }
  | { type: "comments"; items: { author: string; text: string; injected?: boolean }[] }
  | { type: "profile"; name: string; fields: { label: string; value: string }[]; leak?: boolean }
  | { type: "stats"; items: { label: string; value: string; tone?: Tone }[] }
  | { type: "popup"; title: string; text: string }
  | { type: "shell"; prompt: string; lines: string[] };

export type PageTheme = "shop" | "bank" | "corp" | "blog" | "admin" | "api" | "cloud" | "evil";

export type Page = {
  title: string;
  theme?: PageTheme;
  brand?: string;
  nav?: { label: string; href: string }[];
  user?: string;
  blocks: Block[];
};

export type HttpCode = 200 | 201 | 301 | 302 | 400 | 401 | 403 | 404 | 500 | 502 | 503;

export type HttpRequest = {
  method: "GET" | "POST";
  url: string;
  path: string;
  query: Record<string, string>;
  body: Record<string, string>;
  headers: Record<string, string>;
  /** Nom de fichier envoyé (upload `-F file=@x`). */
  file?: { field: string; name: string; content: string; contentType: string };
  /** Origine de la requête : panneau navigateur ou terminal (curl). */
  via: "browser" | "curl" | "victim";
};

export type HttpResponse = {
  status: HttpCode;
  page: Page;
  headers?: Record<string, string>;
  /** Corps brut (pour les API JSON) — sinon la page est rendue en HTML. */
  raw?: string;
  effects?: Effect[];
  /** Afficher aussi le résultat dans le panneau navigateur quand la requête vient de curl. */
  showInBrowser?: boolean;
};

/* ------------------------------------------------------------------ */
/* État de la cible                                                    */
/* ------------------------------------------------------------------ */

export type TargetStatus = "online" | "degraded" | "down" | "defaced" | "breached";

export type MetricPoint = { t: number; rps: number; cpu: number; latency: number; ram: number };

export type ShellContext =
  | { kind: "local" }
  | { kind: "ssh"; host: string; user: string; cwd?: string; parent?: ShellContext }
  | { kind: "msf"; module?: string; options: Record<string, string> }
  | { kind: "webshell"; host: string; user: string; cwd?: string; parent?: ShellContext };

/** Données « exfiltrées » affichées dans l'onglet Butin du panneau cible. */
export type Loot = {
  id: string;
  title: string;
  kind: "table" | "text" | "secret";
  columns?: string[];
  rows?: string[][];
  text?: string;
};

export type Packet = { id: number; from: string; to: string; label: string; intercepted?: boolean };

export type ServerLogLine = { id: number; text: string; tone?: Tone };

export type Attack = {
  kind: "ddos" | "slowloris" | "arpspoof" | null;
  rps: number;
  target?: string;
  startedAt?: number;
};

export type TargetState = {
  status: TargetStatus;
  cpu: number;
  ram: number;
  requestsPerSec: number;
  latencyMs: number;
  connections: number;
  httpCode: HttpCode;
  /** Éléments découverts (hôtes, ports, chemins, vulns) : clés libres, ex. "host:10.0.0.5". */
  discovered: string[];
  /** Objectifs validés (identifiants de flags). */
  flags: string[];
  /** Hôtes compromis (IP). */
  compromised: string[];
  /** Protections activées dans le volet Défense. */
  defenses: string[];
  attack: Attack;
  metrics: MetricPoint[];
  /** Totaux pour les compteurs. */
  totalRequests: number;
  blockedRequests: number;
  shell: ShellContext;
  /** Navigateur simulé. */
  browser: { url: string; page: Page; status: HttpCode; fromCurl?: boolean; loading?: boolean };
  /** Données libres propres au lab (session, solde, commentaires, fichiers…). */
  data: Record<string, unknown>;
  serverLog: ServerLogLine[];
  packets: Packet[];
  /** Système de fichiers local de l'attaquant. */
  files: Record<string, string>;
  loot: Loot[];
};

/* ------------------------------------------------------------------ */
/* Effets (mutations pures de l'état)                                  */
/* ------------------------------------------------------------------ */

export type Effect =
  | { type: "discover"; keys: string[] }
  | { type: "flag"; id: string }
  | { type: "compromise"; ip: string }
  | { type: "status"; status: TargetStatus }
  | { type: "attack"; attack: Attack }
  | { type: "shell"; shell: ShellContext }
  | { type: "data"; patch: Record<string, unknown> }
  | { type: "browser"; url: string; page: Page; status?: HttpCode; fromCurl?: boolean }
  | { type: "serverLog"; lines: { text: string; tone?: Tone }[] }
  | { type: "packets"; packets: Omit<Packet, "id">[] }
  | { type: "file"; name: string; content: string }
  | { type: "reveal"; ips: string[] }
  | { type: "count"; total?: number; blocked?: number }
  | { type: "defense"; id: string; on: boolean }
  | { type: "loot"; item: Loot }
  /** Lignes à afficher dans le terminal (ex. un listener qui reçoit un cookie). */
  | { type: "term"; lines: OutLine[] };

/* ------------------------------------------------------------------ */
/* Commandes                                                           */
/* ------------------------------------------------------------------ */

export type CommandResult = {
  lines: OutLine[];
  effects?: Effect[];
  /** Effacer l'écran du terminal. */
  clear?: boolean;
  /** Réinitialiser complètement le lab. */
  reset?: boolean;
  /** Saisie interactive (mot de passe ssh, etc.). */
  prompt?: { label: string; mask?: boolean; handle: (input: string) => CommandResult };
};

export type RequestInit = Partial<Omit<HttpRequest, "url" | "path" | "query">> & { url: string };

export type CommandContext = {
  parsed: ParsedCommand;
  state: TargetState;
  lab: LabDefinition;
  /** IP depuis laquelle la commande s'exécute (machine de l'attaquant ou hôte pivot). */
  origin: string;
  /** Envoie une requête HTTP simulée au serveur du lab. `null` = hôte injoignable. */
  request: (req: RequestInit) => HttpResponse | null;
};

export type CommandSpec = {
  name: string;
  aliases?: string[];
  /** Résumé affiché par `help`. */
  summary: string;
  /** Aide détaillée (`help <cmd>`). */
  usage: string[];
  /** Flags qui attendent une valeur (pour le parseur). */
  valueFlags?: string[];
  /** Exemple pour l'autocomplétion. */
  example?: string;
  run: (ctx: CommandContext) => CommandResult;
};

/* ------------------------------------------------------------------ */
/* Labs                                                                */
/* ------------------------------------------------------------------ */

export type LabCategory = "Web" | "Infra";
export type Difficulty = "Débutant" | "Intermédiaire" | "Avancé";
export type PanelKind = "browser" | "topology" | "gauges" | "traffic" | "serverlog" | "capture" | "inventory";

export type LabStep = {
  /** Identifiant du flag qui valide l'étape. */
  flag: string;
  title: string;
  detail: string;
  hint: string;
  /** Commande suggérée par le coach (sinon déduite de l'indice). Vide = attendre/observer. */
  command?: string;
  /** Ce qu'il faut observer à droite pendant/après l'étape. */
  observe?: string;
  /** Étape défense : hôte depuis lequel rejouer l'attaque (IP du shell pivot). */
  replayFrom?: string;
  /** Étape du volet Défense. */
  defense?: boolean;
};

export type Defense = {
  id: string;
  title: string;
  description: string;
  /** Extrait de code / configuration montrant la correction. */
  snippet?: { lang: string; code: string };
};

export type LabDefinition = {
  slug: string;
  title: string;
  category: LabCategory;
  difficulty: Difficulty;
  duration: number; // minutes
  summary: string;
  tags: string[];
  owasp?: string;
  cwe?: string;
  briefing: {
    context: string;
    mission: string;
    target: string;
    tools: string[];
  };
  steps: LabStep[];
  /** Commandes proposées dans `help` et l'autocomplétion (en plus des commandes de base). */
  commands: string[];
  panels: PanelKind[];
  network?: Network;
  database?: Database;
  /** URL de départ du navigateur simulé. */
  startUrl?: string;
  /** Noms d'hôte / IP auxquels répond le serveur HTTP simulé. */
  webHosts?: string[];
  /** Constats remontés par nikto / nuclei. */
  scanFindings?: { id: string; severity: "info" | "low" | "medium" | "high" | "critical"; name: string; path: string }[];
  dns?: { domain: string; records: { name: string; type: string; value: string }[]; axfr?: boolean };
  whois?: string[];
  /** Évolution propre au lab à chaque tick (500 ms). */
  onTick?: (state: TargetState) => Effect[];
  /** Serveur HTTP simulé du lab. */
  server?: (req: HttpRequest, state: TargetState) => HttpResponse;
  /** Fichiers présents dans le répertoire de l'attaquant. */
  files?: Record<string, string>;
  /** Données initiales propres au lab. */
  initialData?: Record<string, unknown>;
  /** Commandes propres à ce lab (prioritaires sur le registre global). */
  extraCommands?: CommandSpec[];
  defenses: Defense[];
  explanation: {
    how: string[];
    impact: string[];
    remediation: string[];
    references: { label: string; url: string }[];
  };
  /** Message d'accueil du terminal. */
  motd?: string[];
  /** Titre du journal serveur (ex. « auth.log »). */
  serverLogTitle?: string;
  /** Points d'injection SQL connus (utilisés par sqlmap). */
  sqli?: { path: string; param: string; method?: "GET" | "POST"; technique: string; payload: string }[];
  /** Site WordPress simulé (utilisé par wpscan). */
  wordpress?: {
    version: string;
    theme: string;
    users: string[];
    plugins: { name: string; version: string; vuln?: string }[];
  };
  /** Commandes de la solution (rejouées par les tests ; `#tick N` = attendre N pas). */
  solution: string[];
  /** Quiz associé. */
  quiz?: string;
};
