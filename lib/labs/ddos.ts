import type { HttpRequest, HttpResponse, LabDefinition, Page } from "../engine/types";

const BRAND = "Boutique Céleste";
const HOST = "boutique.hackinx.lab";

function shopPage(status: HttpResponse["status"]): Page {
  if (status === 503) {
    return {
      title: "503 Service Unavailable",
      theme: "shop",
      blocks: [
        { type: "hero", title: "503", subtitle: "Service Unavailable" },
        { type: "alert", tone: "danger", title: "Site indisponible", text: "Le serveur est saturé et ne peut plus répondre. Réessayez plus tard." },
      ],
    };
  }
  return {
    title: `${BRAND} — boutique en ligne`,
    theme: "shop",
    brand: BRAND,
    nav: [
      { label: "Accueil", href: "/" },
      { label: "Catalogue", href: "/catalogue" },
      { label: "Panier", href: "/panier" },
    ],
    blocks: [
      { type: "hero", title: BRAND, subtitle: "La boutique en ligne de démonstration HACKINX" },
      {
        type: "cards",
        items: [
          { title: "Casque audio", text: "129,00 €", badge: "-20%" },
          { title: "Clavier mécanique", text: "89,00 €" },
          { title: "Souris ergonomique", text: "49,00 €" },
          { title: "Webcam HD", text: "69,00 €" },
          { title: "Micro USB", text: "99,00 €" },
          { title: "Tapis XXL", text: "24,00 €" },
        ],
      },
      { type: "text", text: "Livraison 24 h — paiement sécurisé — service client 7j/7.", tone: "muted" },
    ],
  };
}

function server(req: HttpRequest, state: { status: string }): HttpResponse {
  const status = state.status === "down" ? 503 : state.status === "degraded" ? 200 : 200;
  return { status, page: shopPage(status as HttpResponse["status"]) };
}

export const ddosLab: LabDefinition = {
  slug: "ddos",
  title: "Déni de service (DDoS) — faire tomber un site",
  category: "Infra",
  difficulty: "Débutant",
  duration: 10,
  summary:
    "Observez en direct une cible saturer, ralentir, renvoyer des 503 puis devenir inaccessible — puis activez une contre-mesure qui absorbe l'attaque.",
  tags: ["disponibilité", "DoS", "rate-limiting", "CDN"],
  cwe: "CWE-400",
  owasp: "A04:2021",
  briefing: {
    context:
      "La boutique de démonstration tourne derrière un seul serveur sans protection. Vous allez simuler une montée en charge massive et mesurer l'effet sur sa disponibilité.",
    mission:
      "Saturer le serveur jusqu'à l'indisponibilité (503), observer la récupération après arrêt, puis activer une protection et vérifier qu'elle tient.",
    target: `${HOST} (10.0.0.5)`,
    tools: ["ddos", "stop", "status", "curl", "defense"],
  },
  startUrl: `http://${HOST}/`,
  webHosts: [HOST, "10.0.0.5"],
  panels: ["browser", "gauges", "traffic", "serverlog"],
  commands: ["ddos", "stop", "curl", "ping", "status"],
  serverLogTitle: "access.log (nginx)",
  steps: [
    { flag: "ddos:launched", title: "Lancer la simulation de charge", detail: "Envoyer un flot de requêtes vers la cible.", hint: "ddos --target 10.0.0.5 --rps 50000" },
    { flag: "ddos:degraded", title: "Dégrader le service", detail: "La charge fait grimper le CPU et la latence.", hint: "Augmentez le débit : --rps 60000 et observez les jauges.", command: "", observe: "Les jauges CPU et la latence grimpent, le site ralentit." },
    { flag: "ddos:down", title: "Rendre le site indisponible (503)", detail: "Le serveur ne répond plus.", hint: "Maintenez la charge quelques secondes : le code HTTP passe à 503.", command: "", observe: "Patientez : le navigateur de droite affiche bientôt « 503 Service Unavailable »." },
    { flag: "ddos:recovered", title: "Restaurer le service", detail: "Après arrêt, le serveur récupère.", hint: "Tapez 'stop' puis attendez le retour à la normale.", command: "stop", observe: "Le CPU redescend et le site revient en ligne." },
    { flag: "defended", title: "Activer une contre-mesure efficace", detail: "Le rate-limiting absorbe l'attaque.", hint: "defense on rate-limit, puis relancez l'attaque.", defense: true },
  ],
  server,
  defenses: [
    {
      id: "rate-limit",
      title: "Limitation de débit (rate limiting)",
      description: "Plafonne le nombre de requêtes par IP : le trafic abusif est rejeté avant d'épuiser le serveur.",
      snippet: {
        lang: "nginx",
        code: `limit_req_zone $binary_remote_addr zone=api:10m rate=20r/s;

server {
  location / {
    limit_req zone=api burst=40 nodelay;
    proxy_pass http://app;
  }
}`,
      },
    },
    {
      id: "cdn",
      title: "CDN / protection anti-DDoS en amont",
      description: "Un réseau de diffusion filtre et absorbe le trafic volumétrique avant qu'il n'atteigne l'origine.",
      snippet: {
        lang: "text",
        code: `Client → CDN (filtrage L3/L7, cache, scrubbing) → Origine
Seul le trafic légitime (quelques % du volume) atteint le serveur.`,
      },
    },
  ],
  explanation: {
    how: [
      "Un déni de service distribué submerge la cible de requêtes simultanées.",
      "Les ressources (CPU, workers, connexions) s'épuisent : la latence explose puis le serveur renvoie des 503.",
      "Les visiteurs légitimes ne peuvent plus accéder au service — c'est une atteinte à la disponibilité.",
    ],
    impact: [
      "Indisponibilité commerciale (ventes perdues, SLA rompus).",
      "Parfois utilisé comme écran de fumée pendant une autre intrusion.",
    ],
    remediation: [
      "Limitation de débit applicative et filtrage (WAF).",
      "CDN et protection anti-DDoS en amont de l'origine.",
      "Mise à l'échelle automatique, pages de repli et cache agressif.",
      "Détection des schémas de trafic anormaux et blocage des sources.",
    ],
    references: [
      { label: "OWASP — Denial of Service", url: "https://owasp.org/www-community/attacks/Denial_of_Service" },
      { label: "CWE-400 — Uncontrolled Resource Consumption", url: "https://cwe.mitre.org/data/definitions/400.html" },
    ],
  },
  motd: [
    "HACKINX — lab « Déni de service ». Cible : boutique.hackinx.lab (10.0.0.5).",
    "Simulation pédagogique : aucune requête réelle. Tapez 'help' puis 'hint'.",
  ],
  quiz: "infra",
  solution: [
    "ddos --target 10.0.0.5 --rps 50000",
    "#tick 14",
    "stop",
    "#tick 20",
    "defense on rate-limit",
    "ddos --target 10.0.0.5 --rps 60000",
    "#tick 14",
    "stop",
  ],
};
