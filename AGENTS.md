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

Séparer les données du moteur. Une nouvelle arme, un ennemi ou un exo-squelette s’ajoute d’abord dans `src/data/`.

| Dossier | Rôle |
| --- | --- |
| `src/data/` | Définitions : exo-squelettes, armes, ennemis, table d’XP, upgrades, loot (Nanoréparation), constantes d’arène |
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
- Version : `prod.slice.iteration` (ex. `0.1.25`). `prod` reste `0` avant la v1 ; `slice` est la slice en cours ; `iteration` compte les incréments de cette slice, sur 2 chiffres, et repart à `01` à chaque nouvelle slice (`0.2.01`). Les n° de PR restent internes.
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
- `schemaVersion: 2` : migration depuis la v1 (Crédits à 0, progression intacte)
- Stats déjà persistées : runs, kills, meilleur temps, Crédits, premiers kills Mini-boss / Gros Boss par palier
- Emplacements déjà prévus : XP d’armes, Overclock, XP d’exo-squelette, paliers, bonus partagés
