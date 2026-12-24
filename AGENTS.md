# AGENTS.md — Singularity

Guide pour les agents et contributeurs. En cas de doute sur une règle ou une formule, consulter uniquement la section concernée de `GDD.md`, jamais en lecture systématique.

Dans toute la documentation, décrire les mécaniques avec le vocabulaire de Singularity uniquement. Aucune référence ni comparaison à d’autres jeux.

## Stack

- **TypeScript** strict
- **Vite** (dev server + build navigateur)
- **PixiJS** (rendu 2D)
- **Vitest** (tests unitaires de la logique pure)
- **oxlint** + **`@cloudflare/oxlint-config`** (garde-fou anti-slop TypeScript, lint type-aware via `tsrs`)

Cible runtime : navigateur, 60 FPS. Empaquetage Steam plus tard (Electron/Tauri), hors slice actuelle.

## Architecture data-driven

Séparer les données du moteur. Une nouvelle arme, un ennemi ou un châssis s’ajoute d’abord dans `src/data/`.

| Dossier | Rôle |
| --- | --- |
| `src/data/` | Définitions : châssis, armes, ennemis, table d’XP, upgrades, loot (Nanoréparation), constantes d’arène |
| `src/engine/` | Simulation 60 FPS indépendante du rendu (boucle, mouvement, spawn, IA, tirs, collisions, XP, level-up) |
| `src/render/` | Rendu PixiJS greybox (arène, caméra, entités, feedback hit/mort) |
| `src/save/` | Sauvegarde locale JSON versionnée (`schemaVersion`), prête pour Steam Cloud |
| `src/ui/` | HUD, overlay de level-up, écran titre, Game Over |

`src/main.ts` assemble input, simulation, rendu et UI.

## Conventions de code

- TypeScript `strict`, pas de `any`.
- La simulation ne dépend ni de PixiJS ni du DOM.
- Pas de logique de gameplay dans le rendu ou le CSS.
- Les IDs de contenu (`chassis`, `weapon`, `enemy`, `upgrade`) viennent de `src/data/`.
- La sauvegarde passe toujours par `src/save/` : lecture tolérante, fallback, `schemaVersion`.
- Noms de fichiers en camelCase ou kebab-case cohérent dans un même dossier ; exports nommés.
- Commentaires seulement s’ils expliquent une contrainte non évidente.

## Règle de petites PR jouables

Chaque PR doit laisser le jeu **lançable et jouable**. Pas de PR « moteur seulement » sans boucle visible.

- Une PR = un incrément clair (fondation, 3 armes, 3 ennemis, etc.).
- Mettre à jour `ROADMAP.md` si le découpage change.
- Ajouter ou ajuster les tests Vitest de la logique touchée.
- Vérifier `npm run lint`, `npm run typecheck`, `npm test` et `npm run build` avant de proposer la PR.

## Commandes exactes

```bash
npm install
npm run dev
npm run build
npm run lint
npm run typecheck
npm test
```

- `npm run dev` : serveur Vite (par défaut `http://127.0.0.1:5173`).
- `npm run build` : typecheck puis build de production dans `dist/`.
- `npm run lint` : Oxlint avec `@cloudflare/oxlint-config` (`oxlint.config.ts`).
- `npm run typecheck` : `tsc --noEmit`.
- `npm test` : Vitest en une passe (`vitest run`).

## Sauvegarde

- Clé `localStorage` : `singularity.save`
- `schemaVersion: 1` dès la Slice 0
- Stats déjà persistées : runs, kills, meilleur temps
- Emplacements déjà prévus : XP d’armes, Overclock, XP de châssis, paliers, bonus partagés

## Pièges déjà rencontrés (review Slice 0)

À relire avant d’ajouter une arme, un ennemi, une zone ou un spawn. Chaque point a déjà cassé une run ou un test.

### Collisions et volumes

- Une collision de zone ou de ramassage teste le **corps** du châssis (`rayon zone + rayon joueur`), jamais seulement le centre.
- Un projectile perforant continue après un hit tant que `pierceRemaining > 0`. Le `break` ne s’applique qu’au dernier ennemi touché. Tester deux ennemis **superposés dans le même pas**.
- Après un spawn hors arène, `clamp` peut coller l’ennemi sur le châssis. Retenter une position dans l’arène, ou refuser le spawn. Ne jamais laisser un clamp réduire la distance sous `rayon joueur + rayon ennemi`.

### Dégâts, dash, i-frames, pause

- Contact, projectile ennemi, laser et zone doivent partager la même règle : dash, `invulnMs`, mode invincible.
- Un tick de zone qui respecte les i-frames de contact doit aussi **ouvrir** `invulnMs`, sinon le contact de la frame suivante passe encore.
- Au level-up, le jeu est en pause : zones, télégraphes, timers de tick et durées de zone ne s’écoulent pas.
- Ordre d’un tick : contact puis zone, pour que les i-frames de contact couvrent le tick de zone de la même frame.

### Portée, ciblage, spawn

- La portée d’une arme à projectile doit rester `<=` trajet réel (`vitesse × durée de vie`) + rayons. Un upgrade de portée sans vitesse ni durée fait tirer dans le vide.
- Si le GDD dit qu’un ennemi est **cible prioritaire** (Relais), le ciblage automatique le préfère au plus proche.
- `pendingSpawnId` ne doit pas bloquer le flux de masse : si le type en attente n’est pas payable, acheter un type moins cher déjà éligible.
- Un timer de dégâts périodiques ne se remet pas à zéro dès que le châssis sort une frame de la zone.

### Save, input, UI dev

- `writeSave` ne doit jamais interrompre la run (quota, mode privé, stockage indisponible).
- Au `blur` de la fenêtre, vider aussi dash et choix 1/2/3 en attente.
- Game Over masque le panneau dev.

### Reviews périodiques

Toutes les 10 PR, une review cherche erreurs, failles de gameplay, code mort et perf. Les correctifs restent dans cette PR. La run reste lançable en 1 clic.
