import type { LabDefinition, Network } from "../engine/types";

const network: Network = {
  segments: [
    { id: "ext", label: "Attaquant", cidr: "10.0.0.66/32", x: 2, y: 38, w: 20, h: 24 },
    { id: "lan", label: "LAN interne — 10.0.0.0/24", cidr: "10.0.0.0/24", x: 30, y: 6, w: 66, h: 88 },
  ],
  links: [
    { from: "10.0.0.66", to: "10.0.0.1" },
    { from: "10.0.0.1", to: "10.0.0.5" },
    { from: "10.0.0.1", to: "10.0.0.6" },
    { from: "10.0.0.1", to: "10.0.0.10" },
    { from: "10.0.0.1", to: "10.0.0.20" },
  ],
  hosts: [
    { ip: "10.0.0.66", hostname: "kali", role: "attacker", os: "Kali Linux", segment: "ext", x: 10, y: 50, ports: [] },
    {
      ip: "10.0.0.1",
      hostname: "gw.corp.lab",
      role: "router",
      os: "VyOS 1.4",
      segment: "lan",
      x: 40,
      y: 50,
      mac: "00:0c:29:1a:2b:01",
      ports: [{ port: 22, service: "ssh", version: "OpenSSH 8.9p1" }],
    },
    {
      ip: "10.0.0.5",
      hostname: "web01.corp.lab",
      role: "web",
      os: "Linux 5.15 (Ubuntu 22.04)",
      segment: "lan",
      x: 62,
      y: 20,
      mac: "00:0c:29:1a:2b:05",
      ports: [
        { port: 22, service: "ssh", version: "OpenSSH 8.9p1 Ubuntu", banner: "SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.4" },
        { port: 80, service: "http", version: "nginx 1.24.0", banner: "HTTP/1.1 200 OK — Server: nginx/1.24.0" },
        { port: 443, service: "https", version: "nginx 1.24.0" },
      ],
    },
    {
      ip: "10.0.0.6",
      hostname: "db01.corp.lab",
      role: "db",
      os: "Linux 5.15 (Debian 12)",
      segment: "lan",
      x: 84,
      y: 42,
      mac: "00:0c:29:1a:2b:06",
      ports: [
        { port: 22, service: "ssh", version: "OpenSSH 9.2p1 Debian" },
        {
          port: 3306,
          service: "mysql",
          version: "MySQL 8.0.36",
          banner: "5.7.40-log MySQL Community Server",
          vuln: { id: "mysql-info", title: "Service MySQL exposé sur le LAN (devrait être filtré)" },
        },
      ],
    },
    {
      ip: "10.0.0.10",
      hostname: "files.corp.lab",
      role: "file",
      os: "Windows Server 2019",
      segment: "lan",
      x: 62,
      y: 70,
      mac: "00:0c:29:1a:2b:10",
      ports: [
        { port: 139, service: "netbios-ssn", version: "Samba smbd 4" },
        { port: 445, service: "microsoft-ds", version: "Samba smbd 4.17" },
      ],
    },
    {
      ip: "10.0.0.20",
      hostname: "ws-marie.corp.lab",
      role: "workstation",
      os: "Windows 11",
      segment: "lan",
      x: 84,
      y: 74,
      mac: "00:0c:29:1a:2b:20",
      ports: [{ port: 3389, service: "ms-wbt-server", version: "Microsoft Terminal Services" }],
    },
  ],
};

export const nmapLab: LabDefinition = {
  slug: "nmap-recon",
  title: "Reconnaissance réseau (nmap)",
  category: "Infra",
  difficulty: "Débutant",
  duration: 15,
  summary: "Cartographiez une infrastructure simulée : hôtes actifs, ports ouverts, services et versions — la première étape de tout pentest.",
  tags: ["reconnaissance", "nmap", "cartographie", "ports"],
  cwe: "CWE-200",
  briefing: {
    context: "Vous disposez d'un accès au réseau 10.0.0.0/24. Aucune carte de l'infrastructure ne vous a été fournie.",
    mission: "Découvrir les hôtes actifs, énumérer leurs ports et identifier les services et versions. La topologie se dessine à droite au fur et à mesure.",
    target: "Réseau 10.0.0.0/24 (passerelle 10.0.0.1)",
    tools: ["nmap", "ping", "nc", "traceroute"],
  },
  network,
  panels: ["topology", "serverlog", "inventory"],
  commands: ["nmap", "ping", "nc", "traceroute"],
  steps: [
    { flag: "recon:sweep", title: "Découvrir les hôtes actifs", detail: "Balayer le réseau pour lister les machines qui répondent.", hint: "nmap -sn 10.0.0.0/24" },
    { flag: "recon:ports", title: "Énumérer les ports d'un hôte", detail: "Scanner les ports d'une machine découverte.", hint: "nmap 10.0.0.5" },
    { flag: "recon:versions", title: "Identifier les versions de services", detail: "La version révèle les vulnérabilités potentielles.", hint: "nmap -sV 10.0.0.5" },
    { flag: "recon:os", title: "Deviner le système d'exploitation", detail: "Empreinte TCP/IP de la pile réseau.", hint: "nmap -O 10.0.0.5 (ou -A pour tout faire)" },
    { flag: "banner:10.0.0.5:22", title: "Lire une bannière de service", detail: "Se connecter directement à un port pour lire sa bannière.", hint: "nc -v 10.0.0.5 22" },
    { flag: "defended", title: "Constater l'effet d'un pare-feu", detail: "Avec le pare-feu actif, seuls 80/443 restent visibles.", hint: "defense on firewall, puis rescannez db01 : 3306 passe en filtered.", defense: true },
  ],
  defenses: [
    {
      id: "firewall",
      title: "Filtrage réseau (pare-feu / ACL)",
      description: "N'expose que les ports strictement nécessaires (80/443) et filtre le reste : la surface visible par un scan fond.",
      snippet: {
        lang: "bash",
        code: `# N'autoriser que le web en entrée, tout refuser par défaut
ufw default deny incoming
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable`,
      },
    },
    {
      id: "segmentation",
      title: "Segmentation réseau",
      description: "Place la base de données et les postes dans des segments isolés, injoignables directement depuis une machine compromise.",
      snippet: {
        lang: "text",
        code: `VLAN 10 (DMZ)   : web01            ← exposé
VLAN 20 (data)  : db01             ← accessible seulement depuis web01, port 3306
VLAN 30 (users) : postes de travail`,
      },
    },
  ],
  explanation: {
    how: [
      "La reconnaissance cartographie la cible : hôtes vivants, ports ouverts, services et versions.",
      "Un ping scan (-sn) identifie les machines ; un scan de ports révèle les services ; -sV en déduit les versions, et -O le système.",
      "Ces informations guident le choix des attaques ultérieures (versions vulnérables, services exposés).",
    ],
    impact: [
      "Un service oublié ou mal filtré (ex. MySQL exposé) devient un point d'entrée.",
      "La connaissance des versions accélère l'exploitation de failles connues.",
    ],
    remediation: [
      "N'exposer que les ports nécessaires (pare-feu, groupes de sécurité).",
      "Segmenter le réseau pour limiter ce qu'un hôte peut voir.",
      "Masquer les bannières de version et tenir les services à jour.",
      "Détecter les scans (IDS) et journaliser les connexions.",
    ],
    references: [
      { label: "Nmap — Reference Guide", url: "https://nmap.org/book/man.html" },
      { label: "CWE-200 — Exposure of Sensitive Information", url: "https://cwe.mitre.org/data/definitions/200.html" },
    ],
  },
  motd: [
    "HACKINX — lab « Reconnaissance réseau ». Réseau cible : 10.0.0.0/24.",
    "La topologie à droite se complète à mesure de vos découvertes. Tapez 'help'.",
  ],
  quiz: "infra",
  solution: [
    "nmap -sn 10.0.0.0/24",
    "nmap 10.0.0.5",
    "nmap -sV 10.0.0.5",
    "nmap -O 10.0.0.5",
    "nc -v 10.0.0.5 22",
    "defense on firewall",
    "nmap 10.0.0.6",
  ],
};
