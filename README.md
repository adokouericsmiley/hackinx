# HACKINX

Plateforme web **pédagogique** pour apprendre la cybersécurité (web + infrastructure) en **pratiquant** :
un terminal à gauche, la cible qui réagit en direct à droite. Toutes les « attaques » sont **simulées
localement** — aucune action réelle, aucun appel réseau externe.

> ⚠️ **Cadre éthique.** HACKINX est un simulateur d'apprentissage, comme un simulateur de vol. Les techniques
> montrées ne doivent être pratiquées, dans la vraie vie, que sur des systèmes dont vous êtes propriétaire ou
> explicitement autorisé à tester.

L'application est pensée pour un **ordinateur avec grand écran** (largeur ≥ 1100 px) : sur un écran plus petit,
une page invite à agrandir la fenêtre.

---

## Démarrer

Prérequis : **Node.js 22.12+ ou 24 LTS** (Vitest 5 ne démarre pas sous Node 25 ; l'app elle-même tourne).

```bash
npm install
npm run dev
```

Ouvrez http://localhost:3000.

Scripts utiles :

```bash
npm run dev        # développement
npm run build      # build de production
npm run lint       # ESLint (eslint .)
npm run typecheck  # tsc --noEmit
npm run test       # tests Vitest (parseur + moteur + solutions de labs)
npm run format     # Prettier
```

## Labs et parcours guidé

Les 10 labs sont jouables. Ils sont présentés dans l'ordre du parcours conseillé (`LEARNING_PATH` dans `lib/labs/index.ts`) :

| # | Lab | Catégorie | Niveau |
| --- | --- | --- | --- |
| 1 | Reconnaissance réseau (nmap) | Infra | Débutant |
| 2 | Déni de service (DDoS) | Infra | Débutant |
| 3 | Injection SQL | Web | Débutant |
| 4 | XSS (réfléchi + stocké) | Web | Débutant |
| 5 | Brute force SSH | Infra | Intermédiaire |
| 6 | IDOR / contrôle d'accès | Web | Intermédiaire |
| 7 | SSRF (métadonnées cloud) | Web | Intermédiaire |
| 8 | JWT `alg:none` | Web | Avancé |
| 9 | MITM (ARP spoofing) | Infra | Avancé |
| 10 | Pivot / mouvement latéral | Infra | Avancé |

**Guidage de l'apprenant**
- Au premier lab, une visite en 4 écrans présente le terminal, la cible et la défense.
- Le **coach** (`components/CoachBar.tsx`, logique pure dans `lib/guide.ts`) affiche l'étape en cours. Il révèle l'aide progressivement : d'abord un indice, puis la commande. La commande peut être **insérée** dans le terminal, et l'apprenant la valide lui-même avec Entrée.
- Le test `lib/guide.test.ts` vérifie qu'en suivant uniquement le coach, on termine chacun des 10 labs.
- En fin de lab, un bouton propose le quiz et le **lab suivant**. L'accueil et le catalogue affichent la progression et le prochain lab recommandé.

## Architecture

```
app/              pages (accueil, /labs, /labs/[slug], /quiz, /quiz/[slug])
components/       UI : SplitView, Terminal, VictimSite, ServerGauges, TrafficChart,
                  InfraTopology, Inventory, ServerLog, LabBriefing, DefensePanel,
                  Explanation, Quiz, LabRunner, DesktopGuard, EthicsBanner
lib/
  engine/
    types.ts            modèle d'état de la cible + types partagés
    commandParser.ts    découpe une ligne en { cmd, args, flags, tokens }
    simulationEngine.ts état initial, effets, requêtes HTTP simulées, boucle temps réel
    shell.ts            mini-shell virtuel (ls, cat, cd, id…) pour les sessions distantes
    helpers.ts          sorties terminal, réseau simulé, rendu de page, JWT, tableaux ASCII
    objectives.ts       progression (étapes / flags)
    commands/           registre des commandes simulées (builtins, recon, attack, defense)
  labs/             définition déclarative de chaque lab (ddos.ts, nmap-recon.ts, …)
  quizzes/          banques de questions (web, infra, final)
  store.ts          store Zustand + progression localStorage
```

### Boucle de simulation

```
ligne tapée ─► parseCommand ─► handler (registre) ─► { lignes, effets }
                                                       │
                     applyEffects(state, effets) ◄─────┘
                                                       │
            VictimSite / jauges / topologie réagissent à l'état
```

Rien n'accède au réseau ni au système : tout est calculé en mémoire.

## Ajouter un lab

1. Créez `lib/labs/<slug>.ts` exportant une `LabDefinition` (titre, briefing, étapes/objectifs, cible simulée
   — `server()` pour le web ou `network` pour l'infra —, défenses, explication, et un champ `solution` rejoué
   par les tests). Pour une étape dont l'indice est rédigé en prose, renseignez `command` (commande proposée par le
   coach, `""` = observer) et éventuellement `observe`.
2. Ajoutez-le à `LAB_DEFINITIONS` dans `lib/labs/index.ts` puis placez son slug dans `LEARNING_PATH`.
3. Déclarez ses `panels` (`browser`, `topology`, `gauges`, `traffic`, `serverlog`, `inventory`) : `LabRunner`
   assemble automatiquement l'écran partagé.

Aucune page à écrire : `app/labs/[slug]/page.tsx` et `LabRunner` s'occupent du rendu.

## Ajouter une commande simulée

1. Créez un `CommandSpec` (nom, aliases, `summary`, `usage`, `run(ctx)` → `{ lines, effects }`).
2. Enregistrez-le dans `lib/engine/commands/index.ts`, ou directement dans un lab via `extraCommands`.
3. La commande n'apparaît dans un lab que si son nom figure dans le tableau `commands` du lab.

## Ajouter un quiz

Ajoutez une entrée à `QUIZZES` dans `lib/quizzes/index.ts` (questions QCM / vrai-faux, bonne réponse,
explication, référence OWASP/CWE). La page `/quiz/[slug]` et le composant `Quiz` font le reste.

## Idée directrice

Le but n'est pas de fournir des outils d'attaque, mais de **faire comprendre** les failles en les **montrant en
action** dans un bac à sable sûr — puis de montrer **comment s'en défendre**. Chaque lab offensif se termine par
ses contre-mesures.
