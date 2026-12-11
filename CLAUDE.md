# HACKINX — Prompt de construction (pour Claude Code)

> Ce fichier est le **cahier des charges** du projet. Claude Code le lit automatiquement
> au démarrage. Il peut aussi servir de prompt à copier-coller (voir `PROMPT.md`).

---

## 1. Rôle et objectif

Tu es un développeur full-stack senior **et** un expert en sécurité offensive.
Construis **HACKINX**, une plateforme web **pédagogique** d'apprentissage de la
cybersécurité, où l'apprenant **pratique** les failles (web + infrastructure) dans
des **simulations sûres et entièrement locales**.

Principe central du produit : **écran partagé**.
- À **gauche** : un **terminal** où l'apprenant tape des commandes d'attaque.
- À **droite** : la **cible** (un faux site / une infra simulée) qui **réagit en temps réel**.

Exemple qui résume tout le projet : l'apprenant lance une attaque **DDoS** dans le
terminal → à droite, le site ralentit, affiche des erreurs 503, puis devient
**inaccessible** ; une jauge de charge serveur monte au rouge ; quand l'apprenant
arrête l'attaque, le site redevient disponible.

**Rien n'est réel.** Aucune requête n'est envoyée vers un système tiers. Toutes les
« attaques » sont **simulées côté client/serveur de l'app** à des fins d'apprentissage.
C'est un simulateur, comme un simulateur de vol — pas un outil d'attaque.

---

## 2. Garde-fous (NON NÉGOCIABLES)

1. **Aucune attaque réelle.** Le terminal est un **émulateur** : il interprète des
   commandes et déclenche des **animations/états simulés**. Il n'exécute **jamais** de
   vraies commandes système, n'ouvre **aucune** socket réseau vers l'extérieur, ne fait
   **aucun** `fetch` vers un domaine tiers.
2. **Tout est local et hors-ligne.** Le projet tourne entièrement sur `localhost` sans
   dépendance à un service externe.
3. **Bannière éthique** visible : chaque lab rappelle « Simulation à but pédagogique —
   ne reproduisez ces techniques que sur des systèmes autorisés. »
4. **Pas de code malveillant réutilisable.** Les « payloads » affichés sont pédagogiques
   et correspondent à ceux d'un cours ; ils agissent sur la **cible simulée** de l'app,
   pas sur une vraie machine. Ne pas générer de malware, de ransomware, ni de scripts
   d'attaque fonctionnels contre de vrais systèmes.

Si une demande future sort de ce cadre (viser une vraie cible, générer un vrai
exploit), refuse et rappelle le cadre pédagogique.

---

## 3. Stack technique imposée

- **Next.js 16.5.0** (App Router), **React 19**, **TypeScript** (strict).
- **Tailwind CSS v4** pour le style.
- **Framer Motion** pour les animations d'effets (site qui tombe, paquets, etc.).
- **Zustand** pour l'état des simulations (état serveur, logs, progression).
- **lucide-react** pour les icônes. **Recharts** pour les graphes (charge CPU, trafic).
- Aucune base de données au départ : contenu des labs et quiz en **fichiers TS/JSON**.
- Thème **sombre, type terminal/hacker** (vert/cyan sur fond sombre), soigné et lisible,
  sans tomber dans le cliché illisible. Police monospace pour le terminal (ex. JetBrains
  Mono via `next/font`).

Pin exact : `"next": "16.5.0"`. Ne change pas de version majeure sans raison.

---

## 4. Arborescence cible

```
hackinx/
├── app/
│   ├── layout.tsx                 # layout global, fonts, thème sombre
│   ├── page.tsx                   # accueil : présentation + grille des parcours
│   ├── globals.css
│   ├── labs/
│   │   ├── page.tsx               # catalogue des labs (web + infra), filtres, progression
│   │   └── [slug]/page.tsx        # un lab : écran partagé terminal | cible
│   └── quiz/
│       ├── page.tsx               # liste des quiz
│       └── [slug]/page.tsx        # quiz interactif + score
├── components/
│   ├── Terminal.tsx               # émulateur de terminal (saisie, historique, autocomplete)
│   ├── SplitView.tsx              # écran partagé redimensionnable
│   ├── VictimSite.tsx             # la "cible" web qui réagit (états: ok, lent, 503, defaced…)
│   ├── InfraTopology.tsx          # schéma réseau animé pour les labs infra
│   ├── ServerGauges.tsx           # jauges CPU / RAM / trafic (Recharts)
│   ├── Quiz.tsx                   # moteur de quiz (QCM, vrai/faux, score, explications)
│   ├── LabBriefing.tsx            # objectif, contexte, indices, étapes attendues
│   └── EthicsBanner.tsx
├── lib/
│   ├── engine/
│   │   ├── commandParser.ts       # parse la ligne de commande -> {cmd, args, flags}
│   │   ├── simulationEngine.ts    # état de la cible + réducteurs d'effets
│   │   └── commands/              # 1 fichier par commande simulée (nmap, sqlmap, hydra…)
│   ├── labs/                      # définition déclarative de chaque lab
│   ├── quizzes/                   # banques de questions
│   └── store.ts                   # store Zustand
├── CLAUDE.md                      # ce fichier
├── PROMPT.md
└── README.md
```

---

## 5. Le moteur de simulation (cœur du projet)

C'est la partie la plus importante. Conçois-la proprement et extensible.

### 5.1 Modèle d'état de la cible

Un store Zustand décrit l'état courant de la cible, par exemple :

```ts
type TargetState = {
  status: 'online' | 'degraded' | 'down' | 'defaced' | 'breached';
  cpu: number;          // 0..100
  ram: number;          // 0..100
  requestsPerSec: number;
  latencyMs: number;
  httpCode: 200 | 301 | 403 | 500 | 503;
  discovered: string[]; // ports/chemins/vulns découverts par l'apprenant
  flags: string[];      // objectifs validés
  logs: LogLine[];
};
```

### 5.2 Boucle de commande

1. L'apprenant tape une commande → `commandParser` la décompose.
2. `simulationEngine` cherche un **handler** pour cette commande dans le contexte du
   lab courant.
3. Le handler **renvoie** : des lignes à afficher dans le terminal (avec délais, effet
   « machine à écrire »), et une **mutation d'état** de la cible.
4. `VictimSite` et les jauges **réagissent** à ce nouvel état en temps réel (animations).

Le terminal supporte : historique (flèches), `clear`, `help`, `help <cmd>`, `hint`,
`reset`, autocomplétion sur Tab, et un **mode scénarisé** (chaque lab attend une
séquence d'étapes et félicite quand un objectif est atteint).

### 5.3 Commandes simulées à implémenter (sortties réalistes mais FAKE)

Reconnaissance / infra : `nmap`, `ping`, `dig`, `whois`, `traceroute`, `netcat/nc`,
`hydra`, `msfconsole` (version très simplifiée, scénarisée), `ssh`.
Web : `curl`, `ffuf`/`gobuster`, `sqlmap`, `nikto`, `wpscan`, `nuclei`.
Attaque dispo : `ddos`/`hping3` (déclenche la montée en charge et la chute du site),
`slowloris`.
Chaque handler produit une sortie **plausible** (formatée comme le vrai outil) mais
intégralement générée localement à partir des données du lab.

---

## 6. Les labs (contenu pédagogique)

Chaque lab est **déclaratif** (`lib/labs/<slug>.ts`) : titre, catégorie, difficulté,
briefing, cible simulée initiale, commandes acceptées, étapes/objectifs, indices,
explication finale (comprendre la faille), et contre-mesures (remédiation).

### 6.1 Labs WEB (reprendre les chapitres du livre fourni)

1. **Injection SQL** : `' OR '1'='1`, UNION, puis `sqlmap` simulé extrait une fausse base.
   Effet : panneau d'admin déverrouillé à droite, données "fuitées" affichées.
2. **XSS (reflected + stored)** : injecter `<script>` dans un champ ; à droite, une
   fausse pop-up / un bandeau "cookie volé (simulé)" apparaît.
3. **CSRF** : page piégée simulée qui déclenche une action sur la cible authentifiée.
4. **SSRF** : forcer la cible à lire `169.254.169.254` → fausses métadonnées cloud.
5. **IDOR / Broken Access Control** : changer un `id` → accéder à la fiche d'un autre user.
6. **Path traversal / LFI** : `../../etc/passwd` → contenu simulé affiché.
7. **Command injection** : `; id` → sortie simulée.
8. **Upload non sécurisé** : déposer un faux `shell.php` → webshell simulé.
9. **Authentification faible** : `hydra` simulé casse un mot de passe faible.
10. **JWT** : décoder un token, exploiter `alg:none`, re-signer → rôle admin simulé.

### 6.2 Labs INFRA / réseau

1. **Reconnaissance réseau** : `nmap` révèle une topologie simulée (hôtes, ports, services)
   dans `InfraTopology`.
2. **Brute force SSH** (`hydra`) : accès simulé obtenu, bannière de shell.
3. **DDoS (le lab vitrine)** : lancer `ddos --target 10.0.0.5 --rps 50000` →
   `requestsPerSec` explose, CPU → 100%, `httpCode` passe 200→503, `VictimSite` affiche
   "503 Service Unavailable" puis un écran d'indisponibilité ; `stop` restaure le site.
   Montre un **graphe de trafic** et un **compteur de requêtes** en direct.
4. **Man-in-the-the-middle (ARP spoof) simulé** : visualiser l'interception de paquets
   sur le schéma réseau.
5. **Pivot / mouvement latéral** : d'un hôte compromis vers un autre segment (schéma).
6. **Durcissement** : après chaque lab offensif, un volet "Défense" montre la contre-mesure
   (pare-feu, rate-limiting, WAF, requêtes paramétrées, etc.) et re-simule l'attaque qui
   échoue une fois la protection activée.

Commence par livrer **entièrement fonctionnels** : le lab **DDoS** (vitrine), le lab
**Injection SQL** et le lab **Reconnaissance nmap**. Les autres peuvent être ébauchés
avec le même patron déclaratif, prêts à compléter.

---

## 7. Quiz

- Un quiz par grande catégorie + un quiz final.
- Types : QCM (une bonne réponse), vrai/faux, "retrouve la commande", "classe la
  sévérité".
- Après chaque réponse : bonne/mauvaise + **explication** + référence (OWASP, CWE).
- Score final, pourcentage, possibilité de recommencer, et **suivi de progression**
  (localStorage) : labs terminés, quiz réussis, badge de complétion.

---

## 8. UX / Design

- Accueil : pitch clair, 3 parcours (Web, Infra, Quiz), bouton "Commencer".
- Catalogue de labs en cartes (catégorie, difficulté, durée, état: à faire/terminé).
- Page lab : `SplitView` terminal | cible, barre d'objectifs en haut, volet briefing/indices
  rétractable, bouton "Réinitialiser le lab", volet "Comprendre & Corriger" à la fin.
- Animations fluides mais sobres ; accessibilité (contraste, focus clavier, le terminal
  doit être pilotable 100% au clavier).
- Responsive : sur mobile, empiler terminal au-dessus de la cible.
- i18n légère : **interface en français** (le public est francophone), code/commandes en
  anglais comme dans la vraie vie.

---

## 9. Qualité et livraison

- TypeScript strict, pas de `any` non justifié. ESLint + Prettier configurés.
- Composants petits et testables ; logique du moteur **pure** et testée (quelques tests
  Vitest sur `commandParser` et `simulationEngine`).
- `README.md` : prérequis, `npm install`, `npm run dev`, structure, comment ajouter un
  lab (patron déclaratif), comment ajouter une commande simulée.
- Tout doit démarrer avec : `npm install && npm run dev` sur http://localhost:3000.
- Commits clairs et atomiques au fur et à mesure.

---

## 10. Plan d'exécution recommandé

1. Vérifier/mettre à jour le scaffold (package.json pinné à next@16.5.0, Tailwind v4, deps).
2. Poser le store Zustand + le modèle d'état de la cible.
3. Construire `Terminal`, `SplitView`, `VictimSite`, `ServerGauges`.
4. Construire le **moteur** (`commandParser`, `simulationEngine`, registre de commandes).
5. Livrer le **lab DDoS** de bout en bout (la démo vitrine).
6. Ajouter le lab **SQLi** et le lab **nmap** (recon infra).
7. Ajouter le **moteur de quiz** + 2 quiz.
8. Écrire les patrons déclaratifs pour les labs restants (ébauches prêtes à compléter).
9. Peaufiner design, responsive, accessibilité, README, tests.

Travaille par itérations, lance `npm run dev` pour vérifier à chaque étape, et garde le
cadre éthique du §2 à chaque lab.
