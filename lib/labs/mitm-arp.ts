import type { LabDefinition, Network } from "../engine/types";

const VICTIM = "10.0.0.21";
const GW = "10.0.0.1";

const network: Network = {
  segments: [{ id: "lan", label: "LAN commuté — 10.0.0.0/24", cidr: "10.0.0.0/24", x: 6, y: 8, w: 88, h: 84 }],
  links: [
    { from: "10.0.0.66", to: GW },
    { from: VICTIM, to: GW },
    { from: GW, to: "10.0.0.2" },
  ],
  hosts: [
    { ip: "10.0.0.66", hostname: "kali", role: "attacker", os: "Kali Linux", segment: "lan", x: 22, y: 70, ports: [] },
    { ip: GW, hostname: "gw.corp.lab", role: "router", os: "VyOS", segment: "lan", x: 50, y: 24, mac: "00:0c:29:00:00:01", ports: [{ port: 53, service: "domain", version: "dnsmasq" }] },
    { ip: "10.0.0.2", hostname: "proxy.corp.lab", role: "web", os: "Linux", segment: "lan", x: 78, y: 24, mac: "00:0c:29:00:00:02", ports: [{ port: 8080, service: "http-proxy", version: "Squid" }] },
    {
      ip: VICTIM,
      hostname: "poste-marie.corp.lab",
      role: "workstation",
      os: "Windows 11",
      segment: "lan",
      x: 50,
      y: 74,
      mac: "00:0c:29:00:00:21",
      ports: [],
    },
  ],
};

export const mitmLab: LabDefinition = {
  slug: "mitm-arp",
  title: "Man-in-the-middle (ARP spoofing)",
  category: "Infra",
  difficulty: "Avancé",
  duration: 20,
  summary: "Positionnez-vous entre un poste et la passerelle par empoisonnement ARP, interceptez des identifiants transitant en clair, puis bloquez l'attaque avec le Dynamic ARP Inspection.",
  tags: ["réseau", "MITM", "ARP", "CWE-300"],
  cwe: "CWE-300",
  briefing: {
    context: `Sur ce réseau local commuté, le poste de Marie (${VICTIM}) communique avec la passerelle (${GW}). L'ARP n'est pas protégé.`,
    mission: "Activer le routage IP, empoisonner le cache ARP pour vous intercaler entre le poste et la passerelle, capturer des identifiants en clair, puis activer le Dynamic ARP Inspection.",
    target: `${VICTIM} ↔ ${GW}`,
    tools: ["arpspoof", "nmap", "defense"],
  },
  network,
  panels: ["topology", "capture", "serverlog"],
  commands: ["arpspoof", "nmap", "ping", "echo"],
  serverLogTitle: "trafic observé",
  steps: [
    { flag: "recon:sweep", title: "Cartographier le LAN", detail: "Repérer la victime et la passerelle.", hint: "nmap -sn 10.0.0.0/24" },
    { flag: "mitm:forward", title: "Activer le routage IP", detail: "Pour relayer le trafic sans couper la victime.", hint: "echo 1 > /proc/sys/net/ipv4/ip_forward" },
    { flag: "mitm:arpspoof", title: "Empoisonner le cache ARP", detail: "S'intercaler entre le poste et la passerelle.", hint: `arpspoof -t ${VICTIM} ${GW}` },
    { flag: "mitm:capture", title: "Intercepter des identifiants", detail: "Lire un login transitant en HTTP clair.", hint: "Avec le routage actif, arpspoof capture les identifiants.", command: `arpspoof -t ${VICTIM} ${GW}`, observe: "La capture de paquets affiche un login transitant en clair." },
    { flag: "defended", title: "Bloquer avec le Dynamic ARP Inspection", detail: "Les réponses ARP forgées sont rejetées.", hint: "defense on dai, puis relancez arpspoof.", defense: true },
  ],
  defenses: [
    {
      id: "dai",
      title: "Dynamic ARP Inspection (+ chiffrement)",
      description: "Le commutateur valide les réponses ARP contre une table de confiance (DHCP snooping) et rejette les trames forgées ; le chiffrement de bout en bout (HTTPS) limite l'impact d'une interception.",
      snippet: {
        lang: "text",
        code: `# Commutateur
ip dhcp snooping
ip arp inspection vlan 10

# + forcer HTTPS/HSTS côté services : le trafic reste chiffré même intercepté`,
      },
    },
  ],
  explanation: {
    how: [
      "L'ARP associe une IP à une adresse MAC, sans authentification.",
      "L'attaquant envoie de fausses réponses ARP : la victime et la passerelle lui envoient leur trafic.",
      "En relayant (routage IP activé), il observe tout le trafic — et lit ce qui n'est pas chiffré.",
    ],
    impact: ["Interception d'identifiants et de sessions, modification du trafic, redirection (DNS, HTTP)."],
    remediation: [
      "Dynamic ARP Inspection + DHCP snooping sur les commutateurs.",
      "Entrées ARP statiques pour les équipements critiques, 802.1X.",
      "Chiffrement systématique (HTTPS/HSTS, VPN) pour neutraliser l'écoute.",
    ],
    references: [
      { label: "CWE-300 — Channel Accessible by Non-Endpoint", url: "https://cwe.mitre.org/data/definitions/300.html" },
      { label: "Cloudflare — ARP spoofing", url: "https://www.cloudflare.com/learning/ddos/glossary/arp-spoofing/" },
    ],
  },
  motd: [`HACKINX — lab « MITM ARP ». Victime ${VICTIM}, passerelle ${GW}.`, "Pensez au routage IP avant d'empoisonner (sinon vous coupez la victime)."],
  quiz: "infra",
  solution: [
    "nmap -sn 10.0.0.0/24",
    "echo 1 > /proc/sys/net/ipv4/ip_forward",
    `arpspoof -t ${VICTIM} ${GW}`,
    "defense on dai",
    `arpspoof -t ${VICTIM} ${GW}`,
  ],
};
