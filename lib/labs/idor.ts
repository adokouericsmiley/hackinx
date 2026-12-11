import type { Effect, HttpRequest, HttpResponse, LabDefinition, Page, TargetState } from "../engine/types";

const HOST = "portail.hackinx.lab";
const SESSION = "s3ss-1007-marie";

/** Dossiers clients fictifs. L'utilisateur connecté est Marie (id 1007). */
const RECORDS: Record<string, { name: string; role: string; iban: string; balance: string; note: string }> = {
  "1001": { name: "Admin Système", role: "admin", iban: "FR76 3000 1007 9999 0000 0001 097", balance: "— (compte technique)", note: "Clé API interne : sk_live_9f2c…" },
  "1006": { name: "Jean Petit", role: "client", iban: "FR76 3000 4005 1234 5678 9012 345", balance: "2 480,10 €", note: "RAS" },
  "1007": { name: "Marie Durand", role: "client", iban: "FR76 3000 4005 8765 4321 0000 111", balance: "1 204,55 €", note: "Compte courant" },
  "1008": { name: "Paul Nkono", role: "client", iban: "FR76 3000 4005 2222 3333 4444 555", balance: "9 870,00 €", note: "Client privilège" },
};

function recordPage(id: string, own: boolean): Page {
  const r = RECORDS[id];
  return {
    title: `Dossier client #${id}`,
    theme: "bank",
    brand: "Banque Céleste — Espace client",
    user: "Marie Durand",
    blocks: [
      { type: "heading", text: `Dossier client #${id}` },
      !own ? { type: "alert", tone: "danger", title: "Données d'un autre client exposées", text: "Ce dossier ne vous appartient pas — contrôle d'accès absent." } : { type: "alert", tone: "success", title: "Votre dossier", text: "Vous consultez vos propres informations." },
      {
        type: "profile",
        name: r.name,
        leak: !own,
        fields: [
          { label: "Rôle", value: r.role },
          { label: "IBAN", value: r.iban },
          { label: "Solde", value: r.balance },
          { label: "Note", value: r.note },
        ],
      },
    ],
  };
}

function loginPage(): Page {
  return {
    title: "Connexion",
    theme: "bank",
    brand: "Banque Céleste",
    blocks: [
      { type: "hero", title: "Espace client", subtitle: "Veuillez vous authentifier." },
      { type: "alert", tone: "warning", title: "401 — Non authentifié", text: "Cookie de session requis (voir session.txt)." },
    ],
  };
}

function server(req: HttpRequest, state: TargetState): HttpResponse {
  const authed = (req.headers.cookie ?? "").includes(SESSION);
  if (req.path === "/" || req.path === "/compte") {
    if (!authed) return { status: 401, page: loginPage() };
    return { status: 200, page: recordPage("1007", true), showInBrowser: true };
  }
  if (req.path === "/dossier") {
    if (!authed) return { status: 401, page: loginPage() };
    const id = req.query.id ?? "1007";
    const r = RECORDS[id];
    if (!r) return { status: 404, page: { title: "404", theme: "bank", blocks: [{ type: "hero", title: "404", subtitle: "Dossier introuvable" }] } };
    const own = id === "1007";

    // Défense : contrôle d'accès serveur — on vérifie que le dossier appartient au titulaire de la session.
    if (!own && state.defenses.includes("access-control")) {
      return {
        status: 403,
        page: { title: "403", theme: "bank", blocks: [{ type: "hero", title: "403", subtitle: "Accès refusé" }, { type: "alert", tone: "success", title: "Contrôle d'accès actif", text: "Le serveur vérifie la propriété du dossier : accès bloqué." }] },
        effects: [{ type: "flag", id: "defended" }],
      };
    }

    const effects: Effect[] = [{ type: "flag", id: own ? "idor:self" : "idor:other" }];
    if (!own) {
      effects.push({ type: "flag", id: "idor:leak" });
      effects.push({
        type: "loot",
        item: { id: `client-${id}`, title: `Dossier client #${id} — ${r.name}`, kind: "table", columns: ["Champ", "Valeur"], rows: [["Rôle", r.role], ["IBAN", r.iban], ["Solde", r.balance], ["Note", r.note]] },
      });
    }
    if (id === "1001") effects.push({ type: "flag", id: "idor:admin" });
    return { status: 200, page: recordPage(id, own), showInBrowser: true, effects };
  }
  return { status: 404, page: { title: "404", theme: "bank", blocks: [{ type: "hero", title: "404", subtitle: "Not Found" }] } };
}

export const idorLab: LabDefinition = {
  slug: "idor",
  title: "IDOR / Broken Access Control",
  category: "Web",
  difficulty: "Intermédiaire",
  duration: 15,
  summary: "Modifiez un identifiant dans l'URL pour consulter le dossier d'un autre client, puis imposez un contrôle d'accès côté serveur.",
  tags: ["contrôle d'accès", "OWASP A01", "IDOR"],
  owasp: "A01:2021",
  cwe: "CWE-639",
  briefing: {
    context: "Vous êtes connecté à l'espace client de la Banque Céleste en tant que Marie Durand (dossier #1007). Chaque dossier est accessible via /dossier?id=…",
    mission: "Accéder à votre dossier, puis changer l'identifiant pour consulter celui d'un autre client, et enfin le dossier administrateur (#1001). Activez ensuite le contrôle d'accès.",
    target: `http://${HOST}/`,
    tools: ["curl", "open", "defense"],
  },
  startUrl: `http://${HOST}/`,
  webHosts: [HOST],
  panels: ["browser", "serverlog"],
  commands: ["curl", "open"],
  serverLogTitle: "access.log",
  server,
  initialData: { browserCookie: `session=${SESSION}` },
  files: {
    "session.txt": `Cookie de session (Marie Durand) :\nsession=${SESSION}\n\nExemple :\n  curl -b "session=${SESSION}" "http://${HOST}/dossier?id=1007"`,
  },
  steps: [
    { flag: "idor:self", title: "Consulter votre propre dossier", detail: "Accéder à /dossier?id=1007.", hint: `open http://${HOST}/dossier?id=1007` },
    { flag: "idor:other", title: "Accéder au dossier d'un autre client", detail: "Changer l'identifiant (1006, 1008…).", hint: "Remplacez id=1007 par id=1008 dans l'URL.", command: `open http://${HOST}/dossier?id=1008` },
    { flag: "idor:admin", title: "Atteindre le dossier administrateur", detail: "Le dossier #1001 expose une clé interne.", hint: "Essayez id=1001.", command: `open http://${HOST}/dossier?id=1001` },
    { flag: "defended", title: "Imposer un contrôle d'accès", detail: "Le serveur doit vérifier la propriété du dossier.", hint: "defense on access-control, puis réessayez id=1008 → 403.", defense: true },
  ],
  defenses: [
    {
      id: "access-control",
      title: "Contrôle d'accès côté serveur",
      description: "Le serveur vérifie que l'objet demandé appartient bien à l'utilisateur authentifié, au lieu de se fier à l'identifiant fourni.",
      snippet: {
        lang: "js",
        code: `app.get("/dossier", requireAuth, (req, res) => {
  const dossier = db.find(req.query.id);
  // Vérifier la PROPRIÉTÉ avant de répondre
  if (!dossier || dossier.ownerId !== req.session.userId) {
    return res.status(403).send("Accès refusé");
  }
  res.json(dossier);
});`,
      },
    },
  ],
  explanation: {
    how: [
      "L'application expose chaque ressource via un identifiant direct (/dossier?id=1007).",
      "Elle ne vérifie pas que l'utilisateur connecté est bien le propriétaire : il suffit de changer l'id.",
      "C'est une référence directe non sécurisée (IDOR), sous-catégorie du contrôle d'accès défaillant.",
    ],
    impact: [
      "Fuite de données personnelles d'autres utilisateurs (IBAN, soldes, secrets).",
      "Accès à des comptes privilégiés si leurs identifiants sont devinables.",
    ],
    remediation: [
      "Vérifier l'autorisation côté serveur à chaque accès (propriété de l'objet).",
      "Préférer des identifiants non devinables (UUID) — sans remplacer le contrôle d'accès.",
      "Tester systématiquement les accès horizontaux et verticaux.",
    ],
    references: [
      { label: "OWASP — Broken Access Control", url: "https://owasp.org/Top10/A01_2021-Broken_Access_Control/" },
      { label: "CWE-639 — Authorization Bypass", url: "https://cwe.mitre.org/data/definitions/639.html" },
    ],
  },
  motd: [`HACKINX — lab « IDOR ». Connecté en tant que Marie Durand (#1007) sur ${HOST}.`, "Astuce : « open » ouvre une URL à droite ; « cat session.txt » donne votre cookie."],
  quiz: "web",
  solution: [
    `open http://${HOST}/dossier?id=1007`,
    `open http://${HOST}/dossier?id=1008`,
    `open http://${HOST}/dossier?id=1001`,
    "defense on access-control",
    `open http://${HOST}/dossier?id=1008`,
  ],
};
