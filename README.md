# REDIRECTION – site du forum SUP'COM 2026

Site officiel du forum annuel de SUP'COM (11 novembre 2026), en ligne sur https://forum.supcom.tn.
Il présente le forum sur un campus en 3D, inscrit les visiteurs (billet avec QR code) et
permet à l'équipe d'accueil de contrôler les entrées, même sans connexion internet.

## Choix du framework

| Couche | Technologie | Pourquoi |
| --- | --- | --- |
| Frontend | React 19 + Vite 7 | Interface en composants réutilisables ; rechargement instantané en développement |
| Style | Variables CSS + Tailwind CSS 4 | La charte graphique est définie une fois ; mise en page responsive rapide |
| 3D | Three.js | Le campus de SUP'COM modélisé dans le navigateur (WebGL) |
| Backend | Node.js 22 + Hono | Même langage que le frontend ; API REST légère |
| Base de données | SQLite (intégré à Node) | Un seul fichier, rien d'autre à installer |
| Tests | Vitest, Playwright | Tests de l'API, du code navigateur et du mode hors ligne |

## Fonctionnalités

- **Site public** (une page, 10 sections) : accueil avec compte à rebours, à propos, galerie,
  teaser, intervenants, ateliers, sponsors par niveau, programme, lieu (Google Maps), inscription.
- **Inscription** en plusieurs étapes, vérifiée côté navigateur et côté serveur, qui délivre un
  billet avec QR code. Hors ligne, l'inscription est gardée sur l'appareil et envoyée plus tard.
- **Espace équipe** (`/checkin`, protégé par mot de passe) : scan du QR code, recherche, contrôle
  d'entrée avec alerte si le billet a déjà servi, inscription sur place, liste des inscrits, export
  CSV, statistiques, journal. Il fonctionne hors ligne et se synchronise au retour du réseau.
- **Fiabilité** : base SQLite écrite sur disque à chaque changement, sauvegardes horaires et
  quotidiennes, copie optionnelle vers Google Sheets.

## Lancer le projet

Prérequis : Node.js 22.13 ou plus récent (il contient SQLite).

Dans ce dossier :

```bash
npm install
cp .env.example .env      # sous Windows : copy .env.example .env
npm run dev               # site : http://localhost:5173  ·  équipe : http://localhost:5173/checkin
```

L'espace équipe s'ouvre avec le mot de passe de démonstration **demo2026**, déjà configuré dans
`.env.example` pour un test en local. Il n'a aucun lien avec le site en ligne. Pour en changer,
les commandes qui génèrent `CHECKIN_PASSWORD_SHA256` et `CHECKIN_TOKEN_SECRET` sont écrites dans
le même fichier. La base de données (`data/registrations.sqlite`) est créée au premier lancement.

Le code est aussi publié sur GitHub : https://github.com/raedbenbettaieb/ForumSupcom

Autres commandes :

| Commande | Effet |
| --- | --- |
| `npm test` | Lance les tests automatiques |
| `npm run lint` | Vérifie le code avec ESLint |
| `npm run build` puis `npm start` | Version de production, un seul serveur sur le port 8080 |
| `docker build -t redirection .` | Image Docker de production |

## Organisation du code

```
src/components/   composants React (sections du site, campus 3D, éléments d'interface)
src/checkin/      espace équipe (Desk, People, Stats, Log)
src/services/     appels à l'API et file d'attente hors ligne
src/config/       informations de l'édition (date, lieu, programme)
server/           API Node.js (routes, base de données, sécurité, sauvegardes)
shared/           code commun au navigateur et au serveur
tests/            tests automatiques
docs/             script Google Apps Script de la copie vers Google Sheets
```
