# Prompt à donner à Claude Code

> Astuce : `CLAUDE.md` (dans ce dossier) est **lu automatiquement** par Claude Code au
> démarrage. Tu peux donc simplement ouvrir ce dossier avec Claude Code et dire
> « Construis le projet décrit dans CLAUDE.md, commence par le lab DDoS ».
>
> Sinon, copie-colle le prompt ci-dessous.

---

## Prompt court (copier-coller)

Construis **HACKINX**, une plateforme web **pédagogique** d'apprentissage de la
cybersécurité (web + infrastructure), où l'on **pratique des failles dans des
simulations 100 % locales et sûres** — aucune attaque réelle, aucun appel réseau
externe, c'est un **simulateur**.

Le concept clé est l'**écran partagé** : à gauche un **terminal** où je tape des
commandes d'attaque (nmap, sqlmap, hydra, curl, ddos…), à droite la **cible** (un faux
site / une infra simulée) qui **réagit en temps réel**. Exemple vitrine : je lance une
attaque **DDoS** → le site à droite ralentit, renvoie des 503, puis devient
**inaccessible**, avec jauges de charge et graphe de trafic en direct ; `stop` le
restaure.

Stack imposée : **Next.js 16.5.0** (App Router), **React 19**, **TypeScript strict**,
**Tailwind CSS v4**, **Framer Motion**, **Zustand**, **Recharts**, **lucide-react**.
Thème sombre type terminal, interface en **français**.

Contenu :
- **Labs web** reprenant l'OWASP Top 10 : injection SQL, XSS, CSRF, SSRF, IDOR, path
  traversal/LFI, command injection, upload non sécurisé, auth faible/bruteforce, JWT.
- **Labs infra** : reconnaissance nmap (topologie réseau animée), bruteforce SSH, **DDoS
  (vitrine)**, MITM/ARP spoof simulé, pivot/mouvement latéral, et un volet **durcissement**
  qui rejoue l'attaque en échec une fois la protection activée.
- **Quiz** par catégorie + quiz final (QCM, vrai/faux), avec explications et score, et
  **progression** sauvegardée en localStorage.

Architecture : un **moteur de simulation** propre et extensible — `commandParser`
(ligne → {cmd,args,flags}), `simulationEngine` (état de la cible + réducteurs d'effets),
un registre de **commandes simulées** (1 fichier par commande, sorties plausibles mais
entièrement fausses), des **labs déclaratifs** (`lib/labs/<slug>.ts` : briefing, cible
initiale, étapes/objectifs, indices, explication de la faille + remédiation).

Garde-fous **non négociables** : le terminal n'exécute **jamais** de vraie commande et
ne fait **aucun** fetch externe ; tous les effets sont simulés dans l'app ; bannière
« simulation pédagogique » sur chaque lab ; ne produis pas de code d'attaque réellement
exploitable contre de vrais systèmes.

Livre d'abord, **de bout en bout et fonctionnels** : le lab **DDoS**, le lab **Injection
SQL**, le lab **Reconnaissance nmap**, et le moteur de **quiz** avec 2 quiz. Puis pose le
patron déclaratif pour les autres labs. Tout doit démarrer avec `npm install && npm run
dev` sur http://localhost:3000. Détaille le README (dont : comment ajouter un lab et une
commande). Les détails complets sont dans `CLAUDE.md` — suis-le.
