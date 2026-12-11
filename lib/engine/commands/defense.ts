import { line } from "../helpers";
import type { CommandSpec } from "../types";

/** Volet Défense accessible au clavier : liste / active / désactive les contre-mesures du lab. */
export const defense: CommandSpec = {
  name: "defense",
  aliases: ["defend"],
  summary: "liste ou active les contre-mesures du lab (defense on <id>)",
  usage: ["defense                 liste des protections", "defense on <id>         active une protection", "defense off <id>        la désactive"],
  example: "defense on rate-limit",
  run: ({ parsed, lab, state }) => {
    const [action, id] = parsed.args;
    if (!action || action === "list") {
      if (!lab.defenses.length) return { lines: [line("Ce lab ne propose pas encore de contre-mesure.", "dim")] };
      return {
        lines: [
          line("Contre-mesures disponibles :", "accent"),
          ...lab.defenses.map((d) => {
            const on = state.defenses.includes(d.id);
            return line(`  [${on ? "ON " : "OFF"}] ${d.id.padEnd(18)} ${d.title}`, on ? "ok" : "out");
          }),
          line(""),
          line("Activez-en une puis rejouez l'attaque pour vérifier qu'elle échoue.", "dim"),
        ],
      };
    }
    const enable = ["on", "enable", "activer"].includes(action);
    const disable = ["off", "disable", "desactiver"].includes(action);
    if (!enable && !disable) return { lines: [line("usage : defense [on|off] <id>", "warn")] };
    const d = lab.defenses.find((x) => x.id === id);
    if (!d) return { lines: [line(`defense: protection inconnue '${id ?? ""}' (tapez 'defense')`, "err")] };
    return {
      lines: [line(`${enable ? "✔ Activée" : "✖ Désactivée"} : ${d.title}`, enable ? "success" : "warn"), ...(enable ? [line(d.description, "dim")] : [])],
      effects: [{ type: "defense", id: d.id, on: enable }],
    };
  },
};
