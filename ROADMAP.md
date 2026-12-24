# ROADMAP — Singularity

Jalons courts. Chaque PR doit rester jouable en 1 clic dans le navigateur.

## PR #1 — Fondation + docs

- `GDD.md`, `AGENTS.md`, `ROADMAP.md`
- Stack TypeScript strict, Vite, PixiJS, Vitest
- Slice 0 greybox : 1 châssis, 1 arme auto-fire, 1 ennemi poursuivant, vagues, gemmes d’XP, level-up 3 choix, HUD, titre, Game Over
- Save JSON `schemaVersion: 1` (stats de runs / kills / meilleur temps, structure prête pour la meta)

## PR #2 — 3 armes + XP persistante & Overclock

- 3 armes data-driven, sélection avant la run
- XP persistante par arme, niveau max commun, bonus partagés au cap
- Barre Overclock infinie (petit gain de dégâts)
- Save : progression d’armes réellement écrite et relue

## PR #3 — 3 ennemis + 2 paliers & XP dégressive + bonus châssis

- 3 ennemis aux silhouettes et patterns lisibles
- 2 paliers de difficulté, déblocage du palier 2
- XP persistante dégressive sur le palier inférieur
- Premiers bonus de châssis partagés au compte
- Save : paliers + XP de châssis

## PR #4 — 3 châssis jouables

- 2 châssis supplémentaires, stats de base distinctes
- Sélection de châssis, montée de stats persistante
- Écran meta minimal (armes, châssis, palier)

## PR #5 — Lisibilité combat

- Feedback juice greybox+ : hits, morts, collecte, level-up
- Densité d’ennemis plus haute sans casser les 60 FPS
- Premier polish HUD / overlay

## PR #6 — Boucle de palier

- Condition de fin de palier (timer + boss léger, ou survie)
- Récompenses de clear, scaling des vagues
- 3ᵉ palier si la dégressive et les maîtrises tiennent la route

## PR #7 — Packaging desktop (préparation Steam)

- Shell Electron ou Tauri
- Save JSON inchangée, prête pour Steam Cloud
- Branchement `steamworks.js` en stub local d’abord

Les PR suivantes (audio, atelier, succès) n’ouvrent qu’après une meta persistante stable.
