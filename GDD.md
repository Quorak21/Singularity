# Singularity — Game Design Document

Document de référence. Court, actionnable, à faire évoluer avec les slices jouables.

## Vision

**Singularity** est un survivors-like 2D top-down, fluide à 60 FPS même avec des centaines d’ennemis.

Univers post-apocalyptique cyber : robots, IA, Singularité. Arènes sombres et industrielles, néons lisibles, châssis, drones, lasers, arcs électriques.

Le joueur incarne un châssis autonome. Les armes tirent toutes seules. Le skill vient du placement, du kiting, et des choix de build en run. La vraie profondeur est la **progression persistante** entre les runs.

Cible : jouable en 1 clic dans le navigateur à chaque PR, puis empaquetable pour Steam (Electron ou Tauri + `steamworks.js`, sauvegarde JSON prête pour Steam Cloud).

## Boucle de run

1. Choisir un châssis (Slice 0 : un seul châssis prototype).
2. Entrer dans une arène. Le châssis se déplace ; les armes auto-fire sur l’ennemi le plus proche.
3. Des vagues de machines spawnent et poursuivent le joueur.
4. Les ennemis tués droppent des gemmes d’XP.
5. Au level-up, le jeu se met en pause et propose 3 upgrades de run.
6. La run se termine à la mort du châssis (Game Over) ou, plus tard, à la clear d’un palier.
7. Les stats de run alimentent la sauvegarde persistante.

Contrôles : WASD, flèches, et ZQSD (AZERTY).

## Progression persistante (cœur du jeu)

### En run

Boucle survivors-like classique : XP de run → level-up → choix parmi 3 upgrades temporaires (dégâts, cadence, vitesse, PV, collecte, multi-tir, réparation).

### Armes — XP persistante

- Chaque arme conserve son XP **entre les runs**.
- Toutes les armes partagent un **niveau max fixe**. Atteindre ce cap débloque les bonus partagés de l’arme sur tout le compte.
- Ensuite s’ouvre une 2ᵉ barre infinie, l’**Overclock** : chaque palier d’Overclock augmente légèrement les dégâts, sans plafond.

### Châssis — XP persistante

- Chaque châssis gagne de l’XP persistante et monte ses **stats de base** dans le temps.
- À certains paliers, le châssis débloque des **stats spécifiques partagées** sur tout le compte (ex. +armure, +rayon de collecte, +chance).

### Paliers de difficulté

- Les paliers se débloquent dans l’ordre. Passer au palier supérieur demande du skill, de la chance, ou du farm de maîtrises.
- L’XP persistante est **dégressive** sur les paliers inférieurs : farmer le palier 1 finit par ne presque plus rien rapporter.
- Objectif : pousser le joueur vers le palier le plus haut qu’il peut tenir, sans bloquer un farm de confort trop rentable.

## Direction visuelle

### Greybox (Slice 0 et fondations)

- Arène sombre industrielle, grille néon.
- Formes géométriques distinctes et lisibles : châssis, ennemis, projectiles, gemmes d’XP.
- Caméra centrée sur le joueur.
- Feedback immédiat de hit et de mort.
- HUD minimaliste : PV, XP, niveau, chrono, kills.

### Cible

- Châssis et drones silhouettés, matériaux métal / câbles / optiques.
- Néons cyan / ambre / magenta sur fond d’usine morte.
- Lasers, arcs électriques, impacts lisibles même en swarm.
- UI d’atelier / hangar pour la meta (armes, châssis, paliers).

## Hors-scope v1

- Multijoueur, coop, classements en ligne.
- Éditeur de niveaux, campagnes narratives longues, cinématiques.
- Craft complexe, inventaire à grilles, économie de loot au sol hors gemmes d’XP.
- Plus de 3 armes / 3 châssis / 3 familles d’ennemis avant que la meta persistante soit solide.
- Audio final, localisation multi-langue, succès Steam, boutique.
- Pathfinding avancé, physique ragdoll, 3D.
- Compte cloud hors structure de save déjà versionnée pour Steam Cloud.

La v1 vise : une run survivors-like solide, 3 armes avec XP persistante + Overclock, 3 châssis avec bonus partagés, plusieurs paliers avec XP dégressive, save locale migrable.
