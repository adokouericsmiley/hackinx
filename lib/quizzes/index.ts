/**
 * Banques de questions. L'accent est mis sur la COMPRÉHENSION des failles et surtout
 * sur les CONTRE-MESURES (requêtes paramétrées, rate-limiting, segmentation, en-têtes…).
 */

export type QuestionType = "qcm" | "truefalse";

export type Question = {
  type?: QuestionType;
  q: string;
  options: string[];
  /** Index de la bonne réponse. */
  answer: number;
  explain: string;
  /** Référence pédagogique (OWASP, CWE…). */
  ref?: string;
  /** Catégorie, pour le bilan par thème. */
  topic?: string;
};

export type Quiz = {
  slug: string;
  title: string;
  description: string;
  category: "Web" | "Infra" | "Transverse";
  questions: Question[];
};

const web: Question[] = [
  {
    q: "La principale défense contre l'injection SQL est :",
    options: ["Masquer les messages d'erreur", "Les requêtes paramétrées (préparées)", "Un mot de passe fort", "Le HTTPS"],
    answer: 1,
    explain:
      "Les requêtes paramétrées séparent le code SQL des données : l'entrée utilisateur ne peut plus être interprétée comme une instruction. C'est la correction de référence.",
    ref: "OWASP A03 • CWE-89",
    topic: "Injection",
  },
  {
    q: "Quel attribut de cookie empêche sa lecture par le JavaScript de la page (et limite le vol via XSS) ?",
    options: ["Secure", "SameSite", "HttpOnly", "Path"],
    answer: 2,
    explain: "HttpOnly rend le cookie inaccessible à document.cookie : même en cas de XSS, le script ne peut pas le lire.",
    ref: "OWASP A05 • CWE-1004",
    topic: "XSS",
  },
  {
    q: "Contre le XSS stocké, la défense la plus robuste côté serveur est :",
    options: [
      "Filtrer le mot « script »",
      "Encoder la sortie selon le contexte (HTML, attribut, JS) et appliquer une CSP",
      "Limiter la taille des champs",
      "Désactiver le cache",
    ],
    answer: 1,
    explain:
      "On encode les données au moment de l'affichage selon le contexte, et une Content-Security-Policy réduit l'impact d'un script injecté. Le filtrage par liste noire est contournable.",
    ref: "OWASP A03 • CWE-79",
    topic: "XSS",
  },
  {
    q: "Une faille IDOR (Insecure Direct Object Reference) se corrige surtout par :",
    options: [
      "Des identifiants non devinables (UUID)",
      "Un contrôle d'autorisation côté serveur à chaque accès",
      "Le chiffrement de l'URL",
      "Le masquage du bouton dans l'interface",
    ],
    answer: 1,
    explain:
      "Il faut vérifier côté serveur que l'utilisateur authentifié a le droit d'accéder à CET objet. Un UUID complique la devinette mais ne remplace pas le contrôle d'accès.",
    ref: "OWASP A01 • CWE-639",
    topic: "Contrôle d'accès",
  },
  {
    q: "Le jeton anti-CSRF protège parce que :",
    options: [
      "Il chiffre le formulaire",
      "Il est imprévisible et lié à la session, donc absent des requêtes forgées par un autre site",
      "Il bloque le JavaScript",
      "Il renouvelle le mot de passe",
    ],
    answer: 1,
    explain:
      "Un site tiers ne connaît pas le jeton lié à la session de la victime : la requête forgée est rejetée. L'attribut SameSite=Lax/Strict renforce cette protection.",
    ref: "OWASP A01 • CWE-352",
    topic: "CSRF",
  },
  {
    q: "Une faille SSRF force…",
    options: [
      "le navigateur de la victime à exécuter du JS",
      "le serveur à émettre des requêtes vers des cibles choisies par l'attaquant (ex. métadonnées cloud internes)",
      "la base de données à révéler ses tables",
      "l'utilisateur à cliquer sur un lien",
    ],
    answer: 1,
    explain:
      "En SSRF, c'est le serveur qui est détourné pour atteindre des ressources internes. Défense : liste blanche de domaines, blocage des IP privées et de 169.254.169.254.",
    ref: "OWASP A10 • CWE-918",
    topic: "SSRF",
  },
  {
    type: "truefalse",
    q: "Vrai ou faux : vérifier l'extension d'un fichier téléversé suffit à empêcher l'exécution d'un webshell.",
    options: ["Vrai", "Faux"],
    answer: 1,
    explain:
      "Faux. L'extension est contournable (double extension, type MIME menti). Il faut stocker hors racine web, interdire l'exécution du dossier d'upload et revalider le contenu.",
    ref: "OWASP A04 • CWE-434",
    topic: "Upload",
  },
  {
    q: "Pour un JWT, la vulnérabilité « alg:none » se corrige en :",
    options: [
      "Allongeant le secret",
      "Refusant explicitement les algorithmes non attendus et en vérifiant toujours la signature",
      "Chiffrant le payload",
      "Réduisant la durée de vie",
    ],
    answer: 1,
    explain:
      "Le serveur doit imposer l'algorithme attendu (ex. RS256) et rejeter « none ». Accepter l'algorithme annoncé dans le token laisse l'attaquant forger un jeton non signé.",
    ref: "OWASP A02 • CWE-347",
    topic: "JWT",
  },
];

const infra: Question[] = [
  {
    q: "Quelle attaque rend un site inaccessible en épuisant ses ressources ?",
    options: ["XSS", "Déni de service (DoS/DDoS)", "Injection SQL", "CSRF"],
    answer: 1,
    explain: "Le DoS/DDoS sature le CPU, les connexions ou la bande passante jusqu'à l'indisponibilité du service.",
    ref: "CWE-400",
    topic: "Disponibilité",
  },
  {
    q: "Le code HTTP renvoyé par un serveur saturé est souvent :",
    options: ["200 OK", "301 Moved", "404 Not Found", "503 Service Unavailable"],
    answer: 3,
    explain: "503 signale que le service est temporairement indisponible (surcharge ou maintenance).",
    ref: "RFC 9110",
    topic: "Disponibilité",
  },
  {
    q: "Contre un flood applicatif, la contre-mesure la plus directe côté serveur est :",
    options: ["Augmenter la taille des logs", "La limitation de débit (rate limiting) par IP/jeton", "Changer le port", "Désactiver IPv6"],
    answer: 1,
    explain: "Le rate limiting plafonne le nombre de requêtes par source ; couplé à un CDN/WAF en amont, il absorbe l'essentiel du trafic abusif.",
    ref: "OWASP A04",
    topic: "Disponibilité",
  },
  {
    type: "truefalse",
    q: "Vrai ou faux : la segmentation réseau empêche un attaquant ayant compromis un serveur web d'atteindre librement la base de données interne.",
    options: ["Vrai", "Faux"],
    answer: 0,
    explain: "Vrai. En cloisonnant les segments et en filtrant les flux, on limite le mouvement latéral après une compromission.",
    ref: "CWE-923",
    topic: "Architecture",
  },
  {
    q: "La meilleure parade au brute force SSH est :",
    options: [
      "Changer le port 22",
      "Authentification par clé + désactivation du login par mot de passe (et MFA)",
      "Un pare-feu applicatif web",
      "Renommer l'utilisateur root",
    ],
    answer: 1,
    explain:
      "Les clés rendent la devinette de mot de passe inopérante. On ajoute fail2ban, la limitation des tentatives et, idéalement, le MFA.",
    ref: "CWE-307",
    topic: "Authentification",
  },
  {
    q: "Le transfert de zone DNS (AXFR) ouvert à tous est un problème car :",
    options: [
      "Il ralentit le DNS",
      "Il divulgue l'ensemble des enregistrements (cartographie de l'infra)",
      "Il casse le HTTPS",
      "Il expose les mots de passe",
    ],
    answer: 1,
    explain: "Un AXFR public révèle tous les noms d'hôtes internes. On restreint les transferts aux seuls serveurs secondaires autorisés (allow-transfer).",
    ref: "CWE-200",
    topic: "Reconnaissance",
  },
  {
    q: "Face à l'ARP spoofing sur un réseau local, une défense efficace est :",
    options: ["Le HTTPS seul", "Le Dynamic ARP Inspection + entrées ARP statiques et 802.1X", "Un mot de passe WiFi", "Désactiver le ping"],
    answer: 1,
    explain:
      "Le DAI valide les réponses ARP contre une table de confiance ; combiné au chiffrement de bout en bout, il neutralise l'interception. Le HTTPS limite l'impact mais n'empêche pas le détournement.",
    ref: "CWE-300",
    topic: "Réseau",
  },
];

const final: Question[] = [
  {
    q: "Dans l'OWASP Top 10 récent, quelle catégorie arrive en tête ?",
    options: ["Injection", "Broken Access Control (contrôle d'accès défaillant)", "XSS", "Mauvaise configuration"],
    answer: 1,
    explain: "Le contrôle d'accès défaillant (A01) est la catégorie la plus répandue : vérifier systématiquement les autorisations côté serveur est essentiel.",
    ref: "OWASP Top 10",
    topic: "Général",
  },
  {
    q: "Le principe du moindre privilège consiste à :",
    options: [
      "Donner les droits admin par défaut",
      "N'accorder que les droits strictement nécessaires à chaque composant/utilisateur",
      "Chiffrer tous les disques",
      "Changer les mots de passe chaque jour",
    ],
    answer: 1,
    explain: "Limiter les privilèges réduit la surface d'attaque et l'impact d'une compromission (défense en profondeur).",
    ref: "CWE-250",
    topic: "Général",
  },
  {
    q: "La « défense en profondeur » signifie :",
    options: [
      "Une seule protection très forte",
      "Plusieurs couches de sécurité indépendantes, pour qu'une faille isolée ne suffise pas",
      "Chiffrer deux fois",
      "Doubler les serveurs",
    ],
    answer: 1,
    explain: "On empile des contrôles (WAF, validation, segmentation, journalisation…) : si une couche cède, les autres contiennent l'attaque.",
    ref: "Défense en profondeur",
    topic: "Général",
  },
  {
    type: "truefalse",
    q: "Vrai ou faux : valider les entrées uniquement côté navigateur (JavaScript) suffit à sécuriser une application.",
    options: ["Vrai", "Faux"],
    answer: 1,
    explain: "Faux. Le client est sous contrôle de l'attaquant : la validation fait autorité uniquement côté serveur.",
    ref: "CWE-602",
    topic: "Général",
  },
  {
    q: "La journalisation et la supervision servent surtout à :",
    options: ["Accélérer le site", "Détecter, comprendre et réagir aux incidents", "Remplacer un pare-feu", "Chiffrer les données"],
    answer: 1,
    explain: "Sans journaux exploitables, une intrusion peut passer inaperçue. La détection fait partie intégrante de la sécurité (OWASP A09).",
    ref: "OWASP A09",
    topic: "Général",
  },
];

export const QUIZZES: Quiz[] = [
  {
    slug: "web",
    title: "Failles Web & contre-mesures",
    description: "Injection SQL, XSS, CSRF, SSRF, IDOR, upload, JWT — et surtout comment s'en protéger.",
    category: "Web",
    questions: web,
  },
  {
    slug: "infra",
    title: "Sécurité Infrastructure & réseau",
    description: "Disponibilité, reconnaissance, authentification, segmentation, défense réseau.",
    category: "Infra",
    questions: infra,
  },
  {
    slug: "final",
    title: "Quiz final — réflexes défensifs",
    description: "OWASP Top 10, moindre privilège, défense en profondeur, validation serveur.",
    category: "Transverse",
    questions: final,
  },
];

export const getQuiz = (slug: string) => QUIZZES.find((q) => q.slug === slug);
