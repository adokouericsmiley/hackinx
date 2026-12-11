import { decodeJwt, encodeJwt } from "../engine/helpers";
import type { Effect, HttpRequest, HttpResponse, LabDefinition, Page, TargetState } from "../engine/types";

const HOST = "api.hackinx.lab";
const SECRET = "dev-secret-change-me";

/** Jeton initial légitime (rôle user), fourni à l'apprenant. */
const USER_TOKEN = encodeJwt({ alg: "HS256", typ: "JWT" }, { sub: "1007", name: "Marie", role: "user" }, SECRET);

function apiPage(title: string, lines: string[], tone: "success" | "danger" | "muted" = "muted"): Page {
  return {
    title,
    theme: "api",
    brand: "API Céleste",
    blocks: [
      { type: "heading", text: title },
      { type: "alert", tone, title: tone === "success" ? "Accès admin accordé" : tone === "danger" ? "Refusé" : "Réponse API", text: lines[0] },
      { type: "code", text: lines.join("\n"), title: "application/json" },
    ],
  };
}

function server(req: HttpRequest, state: TargetState): HttpResponse {
  if (req.path !== "/api/admin" && req.path !== "/api/me") {
    return {
      status: 200,
      page: {
        title: "API Céleste",
        theme: "api",
        blocks: [
          { type: "hero", title: "API Céleste", subtitle: "Points d'accès protégés par JWT." },
          { type: "code", text: "GET /api/me      profil courant\nGET /api/admin   réservé au rôle admin\n\nEn-tête requis : Authorization: Bearer <token>", title: "endpoints" },
        ],
      },
      showInBrowser: true,
    };
  }

  const auth = req.headers.authorization ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const decoded = decodeJwt(token);
  if (!decoded) {
    const raw = JSON.stringify({ error: "jeton manquant ou invalide" });
    return { status: 401, raw, page: apiPage("401 Unauthorized", [raw], "danger"), showInBrowser: true };
  }

  const alg = String(decoded.header.alg ?? "");
  const role = String(decoded.payload.role ?? "user");

  // Vérification de signature SIMULÉE.
  const expected = encodeJwt({ ...decoded.header, alg: "HS256" }, decoded.payload, SECRET).split(".")[2];
  const sigOk = alg === "HS256" && decoded.signature === expected;
  const strict = state.defenses.includes("jwt-verify");

  // Faille : sans durcissement, le serveur accepte alg:none (aucune signature).
  const accepted = strict ? sigOk && alg === "HS256" : alg.toLowerCase() === "none" || sigOk;

  if (!accepted) {
    const raw = JSON.stringify({ error: strict ? "signature invalide (alg imposé: HS256)" : "signature invalide" });
    const effects: Effect[] = strict && alg.toLowerCase() === "none" ? [{ type: "flag", id: "defended" }] : [];
    return { status: 401, raw, page: apiPage("401 Unauthorized", [raw], "danger"), showInBrowser: true, effects };
  }

  if (req.path === "/api/me") {
    const raw = JSON.stringify({ sub: decoded.payload.sub, name: decoded.payload.name, role }, null, 2);
    return { status: 200, raw, page: apiPage("200 — /api/me", [raw]), showInBrowser: true, effects: [{ type: "flag", id: "jwt:me" }] };
  }

  // /api/admin
  if (role !== "admin") {
    const raw = JSON.stringify({ error: "rôle 'admin' requis", role });
    return { status: 403, raw, page: apiPage("403 Forbidden", [raw], "danger"), showInBrowser: true };
  }
  const raw = JSON.stringify({ ok: true, secret_flag: "HKX{jwt_alg_none_bypass}", users: 4213, note: "console d'administration" }, null, 2);
  return {
    status: 200,
    raw,
    page: apiPage("200 — /api/admin", [raw], "success"),
    showInBrowser: true,
    effects: [
      { type: "flag", id: "jwt:admin" },
      { type: "loot", item: { id: "jwt-admin", title: "Réponse /api/admin (accès forgé)", kind: "secret", text: raw } },
    ],
  };
}

export const jwtLab: LabDefinition = {
  slug: "jwt",
  title: "Attaques sur les JWT (alg:none)",
  category: "Web",
  difficulty: "Avancé",
  duration: 25,
  summary: "Décodez un JWT, exploitez l'acceptation de alg:none pour forger un jeton admin, accédez à l'API protégée — puis imposez la vérification de signature.",
  tags: ["JWT", "OWASP A02", "authentification"],
  owasp: "A02:2021",
  cwe: "CWE-347",
  briefing: {
    context: "L'API Céleste protège ses endpoints par JWT. Vous disposez d'un jeton valide de rôle « user » (token.txt). Le serveur accepte, à tort, l'algorithme « none ».",
    mission: "Décoder votre jeton, le reforger en rôle admin avec alg:none, accéder à /api/admin, puis activer la vérification stricte de signature.",
    target: `http://${HOST}/`,
    tools: ["jwt", "curl", "defense"],
  },
  startUrl: `http://${HOST}/`,
  webHosts: [HOST],
  panels: ["browser", "serverlog"],
  commands: ["jwt", "curl", "open"],
  serverLogTitle: "access.log",
  server,
  files: {
    "token.txt": USER_TOKEN,
    "notes.txt": [
      "Jeton courant (rôle user) : voir token.txt",
      "Endpoints : GET /api/me , GET /api/admin (rôle admin requis)",
      "",
      "Pistes :",
      "  jwt decode $(cat token.txt)",
      "  jwt forge $(cat token.txt) --alg none --set role=admin",
      '  curl -H "Authorization: Bearer $(cat forged.txt)" http://api.hackinx.lab/api/admin',
    ].join("\n"),
  },
  steps: [
    { flag: "jwt:decode", title: "Décoder le jeton", detail: "Lire header et payload.", hint: "jwt decode $(cat token.txt)" },
    { flag: "jwt:none", title: "Forger un jeton alg:none admin", detail: "Supprimer la signature et passer role=admin.", hint: "jwt forge $(cat token.txt) --alg none --set role=admin" },
    { flag: "jwt:admin", title: "Accéder à /api/admin", detail: "Envoyer le jeton forgé.", hint: 'curl -H "Authorization: Bearer $(cat forged.txt)" http://api.hackinx.lab/api/admin' },
    { flag: "defended", title: "Imposer la vérification de signature", detail: "Rejeter alg:none et vérifier HS256.", hint: "defense on jwt-verify, puis réessayez avec le jeton forgé → 401.", defense: true },
  ],
  defenses: [
    {
      id: "jwt-verify",
      title: "Algorithme imposé + signature vérifiée",
      description: "Le serveur n'accepte que l'algorithme attendu (HS256) et vérifie réellement la signature ; « none » est refusé.",
      snippet: {
        lang: "js",
        code: `jwt.verify(token, SECRET, {
  algorithms: ["HS256"], // liste blanche : "none" est rejeté
});`,
      },
    },
  ],
  explanation: {
    how: [
      "Un JWT porte son algorithme dans l'en-tête (champ alg).",
      "Un serveur naïf fait confiance à ce champ : avec alg:none, il n'exige plus de signature valide.",
      "On reforge alors le payload (role:admin) sans connaître le secret.",
    ],
    impact: ["Élévation de privilèges, usurpation d'identité, accès aux fonctions d'administration."],
    remediation: [
      "Imposer explicitement l'algorithme attendu côté serveur (liste blanche).",
      "Rejeter alg:none ; vérifier toujours la signature.",
      "Secrets robustes (ou clés asymétriques RS256) et jetons à durée de vie courte.",
    ],
    references: [
      { label: "OWASP — JWT for Java (cheat sheet)", url: "https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html" },
      { label: "CWE-347 — Improper Verification of Signature", url: "https://cwe.mitre.org/data/definitions/347.html" },
    ],
  },
  motd: [`HACKINX — lab « JWT ». API protégée sur ${HOST}.`, "Astuce : « cat notes.txt » résume la marche à suivre."],
  quiz: "web",
  solution: [
    "jwt decode $(cat token.txt)",
    "jwt forge $(cat token.txt) --alg none --set role=admin",
    `curl -H "Authorization: Bearer $(cat forged.txt)" http://${HOST}/api/admin`,
    "defense on jwt-verify",
    `curl -H "Authorization: Bearer $(cat forged.txt)" http://${HOST}/api/admin`,
  ],
};
