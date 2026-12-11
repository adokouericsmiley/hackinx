import type { LabDefinition, Network } from "../engine/types";

const WEB = "10.0.0.5";
const DB = "10.0.1.10";

const dbVfs: Record<string, string> = {
  "/etc/hostname": "db01",
  "/root/flag.txt": "HKX{mouvement_lateral_reussi_segmentez_vos_reseaux}",
  "/root/.mysql_history": ["SELECT * FROM users;", "SHOW DATABASES;", "exit"].join("\n"),
  "/var/backups/dump.sql": "-- Sauvegarde base shopdb (extrait)\nINSERT INTO users VALUES (1,'admin','21232f297a57a5a743894a0e4a801fc3');",
};

const webVfs: Record<string, string> = {
  "/etc/hostname": "web01",
  "/home/deploy/.bash_history": ["ssh root@10.0.1.10", "cd /var/www", "exit"].join("\n"),
  "/home/deploy/notes.txt": "La base db01 (10.0.1.10) n'est joignable que depuis ce serveur. Compte root SSH : voir mot de passe partagé.",
  "/etc/hosts": ["127.0.0.1 localhost", "10.0.1.10 db01.internal"].join("\n"),
};

const network: Network = {
  segments: [
    { id: "ext", label: "Attaquant", cidr: "10.0.0.66/32", x: 2, y: 42, w: 16, h: 20 },
    { id: "dmz", label: "DMZ — 10.0.0.0/24", cidr: "10.0.0.0/24", x: 24, y: 30, w: 34, h: 44 },
    { id: "lan", label: "Interne — 10.0.1.0/24", cidr: "10.0.1.0/24", x: 64, y: 30, w: 32, h: 44 },
  ],
  links: [
    { from: "10.0.0.66", to: WEB },
    { from: WEB, to: DB },
  ],
  hosts: [
    { ip: "10.0.0.66", hostname: "kali", role: "attacker", os: "Kali Linux", segment: "ext", x: 9, y: 52, ports: [] },
    {
      ip: WEB,
      hostname: "web01.corp.lab",
      role: "web",
      os: "Ubuntu 22.04",
      segment: "dmz",
      x: 40,
      y: 52,
      mac: "00:0c:29:cc:00:05",
      extraIps: ["10.0.1.1"],
      ports: [
        { port: 22, service: "ssh", version: "OpenSSH 8.9p1" },
        { port: 80, service: "http", version: "nginx 1.24" },
      ],
      creds: [{ service: "ssh", user: "deploy", password: "welcome" }],
      files: webVfs,
    },
    {
      ip: DB,
      hostname: "db01.internal",
      role: "db",
      os: "Debian 12",
      segment: "lan",
      x: 80,
      y: 52,
      mac: "00:0c:29:cc:01:10",
      hidden: true,
      reachableFrom: [WEB, "10.0.1.1"],
      ports: [
        { port: 22, service: "ssh", version: "OpenSSH 9.2p1" },
        { port: 3306, service: "mysql", version: "MySQL 8.0" },
      ],
      creds: [{ service: "ssh", user: "root", password: "azerty" }],
      files: dbVfs,
    },
  ],
};

export const pivotLab: LabDefinition = {
  slug: "pivot",
  title: "Pivot / mouvement latéral",
  category: "Infra",
  difficulty: "Avancé",
  duration: 25,
  summary: "Compromettez un serveur en DMZ, servez-vous-en comme rebond pour scanner un segment interne inaccessible de l'extérieur, atteignez la base de données — puis segmentez.",
  tags: ["post-exploitation", "pivot", "segmentation", "CWE-923"],
  cwe: "CWE-923",
  briefing: {
    context: "web01 (10.0.0.5) est en DMZ et possède une seconde interface vers le réseau interne 10.0.1.0/24, injoignable directement depuis votre machine.",
    mission: "Prendre pied sur web01, scanner le réseau interne depuis ce rebond, puis vous connecter à la base db01 (10.0.1.10) et lire son drapeau. Activez ensuite la segmentation.",
    target: "web01 (DMZ) → db01 (interne)",
    tools: ["ssh", "nmap", "hydra", "defense"],
  },
  network,
  panels: ["topology", "serverlog", "inventory"],
  commands: ["ssh", "nmap", "hydra", "ping", "nc"],
  serverLogTitle: "journal (rebond)",
  steps: [
    { flag: `ssh:${WEB}`, title: "Compromettre web01 (DMZ)", detail: "Obtenir un shell sur le serveur exposé.", hint: `ssh deploy@${WEB} (mot de passe : welcome)` },
    { flag: "pivot:sweep", title: "Scanner le réseau interne depuis le rebond", detail: "Lancer nmap depuis web01 vers 10.0.1.0/24.", hint: "Une fois connecté : nmap -sn 10.0.1.0/24", command: "nmap -sn 10.0.1.0/24" },
    { flag: `ssh:${DB}`, title: "Rebondir vers db01", detail: "Se connecter à la base interne depuis web01.", hint: `ssh root@${DB} (mot de passe : azerty)` },
    { flag: "read:/root/flag.txt", title: "Lire le drapeau sur db01", detail: "cat /root/flag.txt (vous êtes root).", hint: "cat /root/flag.txt" },
    { flag: "defended", title: "Segmenter le réseau", detail: "Le rebond ne voit alors plus le segment interne.", hint: "defense on segmentation, puis rescannez 10.0.1.0/24 depuis web01.", defense: true, replayFrom: WEB },
  ],
  defenses: [
    {
      id: "segmentation",
      title: "Segmentation & filtrage inter-VLAN",
      description: "Isoler la DMZ du réseau interne : un serveur exposé compromis ne doit pas pouvoir atteindre librement les bases internes.",
      snippet: {
        lang: "text",
        code: `DMZ (10.0.0.0/24)  → Internet autorisé, LAN interne REFUSÉ
LAN (10.0.1.0/24)  → accessible seulement via un bastion contrôlé
Pare-feu : deny DMZ → LAN, journalisation des tentatives`,
      },
    },
  ],
  explanation: {
    how: [
      "Après compromission d'un hôte exposé, l'attaquant l'utilise comme relais (pivot).",
      "Depuis ce rebond, il atteint des segments internes invisibles depuis l'extérieur.",
      "Il progresse de machine en machine (mouvement latéral) vers les données sensibles.",
    ],
    impact: ["Accès aux bases internes et aux systèmes critiques, propagation dans tout le réseau."],
    remediation: [
      "Segmentation réseau stricte et filtrage inter-zones (deny par défaut).",
      "Bastion/jump host contrôlé et journalisé pour accéder à l'interne.",
      "Détection des scans internes, moindre privilège, surveillance est-ouest.",
    ],
    references: [
      { label: "CWE-923 — Improper Restriction of Communication Channel", url: "https://cwe.mitre.org/data/definitions/923.html" },
      { label: "MITRE ATT&CK — Lateral Movement", url: "https://attack.mitre.org/tactics/TA0008/" },
    ],
  },
  motd: [`HACKINX — lab « Pivot ». DMZ ${WEB} → interne ${DB}.`, "Le mot de passe de web01 (deploy/welcome) vous est fourni. Tapez 'help'."],
  quiz: "infra",
  solution: [
    `ssh deploy@${WEB}`,
    "welcome",
    "nmap -sn 10.0.1.0/24",
    `ssh root@${DB}`,
    "azerty",
    "cat /root/flag.txt",
    "exit",
    "defense on segmentation",
    "nmap -sn 10.0.1.0/24",
    "exit",
  ],
};
