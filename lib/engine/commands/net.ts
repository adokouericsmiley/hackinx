/**
 * `arpspoof` SIMULÉ : illustre une attaque de l'homme du milieu sur un réseau local.
 * Aucune trame ARP n'est réellement émise : on anime l'interception sur le schéma et on
 * « capture » des identifiants FICTIFS déclarés par le lab.
 */
import { flag } from "../commandParser";
import { findHost, line } from "../helpers";
import type { CommandSpec, Effect, OutLine } from "../types";

export const arpspoof: CommandSpec = {
  name: "arpspoof",
  aliases: ["ettercap", "bettercap"],
  summary: "empoisonne le cache ARP entre deux hôtes (MITM simulé)",
  usage: ["arpspoof -t <victime> <passerelle>", "arpspoof -t 10.0.0.21 10.0.0.1"],
  valueFlags: ["t", "r", "i"],
  example: "arpspoof -t 10.0.0.21 10.0.0.1",
  run: ({ parsed, lab, state }) => {
    const victimIp = flag(parsed, "t");
    const gwIp = flag(parsed, "r") ?? parsed.args.find((a) => a !== victimIp);
    const victim = findHost(lab, victimIp);
    const gw = findHost(lab, gwIp);
    if (!victim || !gw) return { lines: [line("usage : arpspoof -t <victime> <passerelle>", "warn")] };

    // Défense : Dynamic ARP Inspection — les réponses ARP forgées sont rejetées.
    if (state.defenses.includes("dai")) {
      return {
        lines: [
          line(`${victim.ip} is-at ${state.files ? "02:42:0a:00:00:42" : ""} (tentative)`, "dim"),
          line("[!] réponses ARP rejetées par le commutateur (Dynamic ARP Inspection)", "err"),
          line("La victime conserve l'adresse MAC légitime de la passerelle : interception impossible.", "warn"),
        ],
        effects: [{ type: "flag", id: "defended" }],
      };
    }

    const forwarding = state.data.ipForward === true;
    const out: OutLine[] = [
      line(`${victim.ip} is-at 02:42:0a:00:00:42`, "dim"),
      line(`${gw.ip} is-at 02:42:0a:00:00:42`, "dim"),
      line(`[*] empoisonnement ARP : ${victim.hostname} ↔ ${gw.hostname} — trafic redirigé via vous`, "warn"),
    ];
    const packets: Omit<{ id: number; from: string; to: string; label: string; intercepted?: boolean }, "id">[] = [
      { from: victim.ip, to: "10.0.0.66", label: "HTTP GET /login", intercepted: true },
      { from: "10.0.0.66", to: gw.ip, label: "(relayé)", intercepted: true },
      { from: gw.ip, to: "10.0.0.66", label: "HTTP 200", intercepted: true },
      { from: "10.0.0.66", to: victim.ip, label: "(relayé)", intercepted: true },
    ];
    const effects: Effect[] = [
      { type: "attack", attack: { kind: "arpspoof", rps: 0, target: victim.ip, startedAt: Date.now() } },
      { type: "packets", packets },
      { type: "flag", id: "mitm:arpspoof" },
      { type: "data", patch: { lastAttack: "arpspoof" } },
    ];

    if (!forwarding) {
      out.push(line("", "dim"), line("[!] le routage IP est désactivé : la victime perd sa connexion (déni de service involontaire).", "err"), line("    Activez-le : echo 1 > /proc/sys/net/ipv4/ip_forward", "dim"));
      return { lines: out, effects };
    }

    out.push(
      line("", "dim"),
      line("[+] trafic de la victime intercepté. Écoute des identifiants en clair…", "ok"),
      line("    sniff: POST /login  username=jdupont&password=Pr1ntemps2024", "accent", 500),
    );
    effects.push(
      { type: "flag", id: "mitm:capture" },
      { type: "loot", item: { id: "mitm-creds", title: "Identifiants interceptés (HTTP en clair, simulé)", kind: "secret", text: "username=jdupont\npassword=Pr1ntemps2024\nhôte : portail interne (HTTP non chiffré)" } },
    );
    return { lines: out, effects };
  },
};

export const NET: CommandSpec[] = [arpspoof];
