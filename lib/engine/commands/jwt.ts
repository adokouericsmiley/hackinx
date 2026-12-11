/**
 * Commande `jwt` : décoder et (re)forger un jeton JWT. La « signature » est SIMULÉE
 * (voir fakeSign dans helpers.ts) : le but est pédagogique, pas cryptographique.
 */
import { flag, hasFlag } from "../commandParser";
import { decodeJwt, encodeJwt, line, multiFlag } from "../helpers";
import type { CommandSpec, Effect, OutLine } from "../types";

export const jwt: CommandSpec = {
  name: "jwt",
  summary: "décode ou reforge un JSON Web Token (simulé)",
  usage: [
    "jwt decode <token>                       affiche header / payload / signature",
    "jwt forge <token> --set role=admin       reforge en modifiant un champ",
    "jwt forge <token> --alg none --set role=admin   supprime la signature (alg:none)",
    "jwt forge <token> --secret <clé> --set role=admin   resigne avec un secret",
  ],
  valueFlags: ["set", "alg", "secret"],
  example: "jwt forge $(cat token.txt) --alg none --set role=admin",
  run: ({ parsed }) => {
    const sub = parsed.args[0];
    const token = parsed.args[1];
    if (!sub || !token) return { lines: [line("usage : jwt decode|forge <token> [options]", "warn")] };
    const decoded = decodeJwt(token);
    if (!decoded) return { lines: [line("jwt: token illisible (3 parties base64url attendues)", "err")] };

    if (sub === "decode") {
      return {
        lines: [
          line("Header :", "accent"),
          line(JSON.stringify(decoded.header, null, 2)),
          line("Payload :", "accent"),
          line(JSON.stringify(decoded.payload, null, 2)),
          line("Signature :", "accent"),
          line(decoded.signature || "(vide)", "dim"),
        ],
        effects: [{ type: "flag", id: "jwt:decode" }],
      };
    }

    if (sub === "forge" || sub === "sign") {
      const header = { ...decoded.header };
      const payload = { ...decoded.payload };
      const alg = flag(parsed, "alg");
      if (alg) header.alg = alg;
      const secret = flag(parsed, "secret");
      for (const kv of multiFlag(parsed.tokens, "set")) {
        const eq = kv.indexOf("=");
        if (eq === -1) continue;
        const key = kv.slice(0, eq);
        const raw = kv.slice(eq + 1);
        const val = raw === "true" ? true : raw === "false" ? false : /^-?\d+$/.test(raw) ? Number(raw) : raw;
        payload[key] = val;
      }
      const forged = encodeJwt(header, payload, secret);
      const effects: Effect[] = [{ type: "flag", id: "jwt:forge" }, { type: "file", name: "forged.txt", content: forged }];
      const out: OutLine[] = [
        line(`Nouveau token (alg=${header.alg}) :`, "accent"),
        line(forged, "ok"),
        line("Enregistré dans forged.txt — utilisez-le avec : curl -H \"Authorization: Bearer $(cat forged.txt)\" …", "dim"),
      ];
      if (hasFlag(parsed, "alg") && alg === "none") effects.push({ type: "flag", id: "jwt:none" });
      return { lines: out, effects };
    }

    return { lines: [line(`jwt: sous-commande inconnue '${sub}' (decode | forge)`, "err")] };
  },
};
