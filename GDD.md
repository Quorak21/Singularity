# Singularity — Game Design Document

Document de référence. Court, actionnable, à faire évoluer avec les slices jouables.

Les décisions ci-dessous sont **validées**. Les jalons futurs (Scraps, coffres, Crédits, mini-boss, events, perks / Joker, tours, obstacles, skills 1-2-3, ateliers, casier, compagnon, défis, raretés, onglet Tâches) sont **documentés ici** et découpés dans `ROADMAP.md`. Ils ne sont pas encore implémentés.

## Vision

**Singularity** est un survivors-like 2D top-down, fluide à 60 FPS même avec des centaines d’ennemis.

Univers post-apocalyptique cyber : robots, IA, Singularité. Arènes sombres et industrielles, néons lisibles, châssis, drones, lasers, arcs électriques.

Le joueur incarne un châssis autonome. Les armes tirent toutes seules. Le skill vient du placement, du kiting, et des choix de build en run. La vraie profondeur est la **progression persistante** entre les runs.

Cible : jouable en 1 clic dans le navigateur à chaque PR, puis empaquetable pour Steam (Electron ou Tauri + `steamworks.js`, sauvegarde JSON prête pour Steam Cloud).

## Rythme et format d’une run (20 min max)

Une run dure **20 minutes maximum**.

| Temps | Contenu |
| --- | --- |
| **0:00 → 10:00** | Vagues de mobs + événements aléatoires. **Aucun Crédit lootable avant 10:00.** |
| **10:00** | **Mini-boss du palier** (taux de drop de Crédits ~50 %). Une fois tué, un **portail d’extraction** s’ouvre. |
| **20:00** | **Gros Boss** de fin de run. |

### Extraction à 10:00

Après la mort du mini-boss, le joueur choisit :

1. **Sortir** par le portail et **sécuriser** Crédits et mods lootés.
2. **Continuer** vers 20:00, en **risquant de tout perdre** en cas de mort — sauf l’**XP persistante**, toujours conservée.

Si le mini-boss n’est **pas tué avant 20:00**, il **reste sur la map**. Le joueur affronte alors **Mini-boss + Gros Boss** en même temps.

Slice 0 actuelle : la run se termine encore à la mort du châssis. Le timer 10:00 / 20:00, les boss et le portail arrivent dans les jalons suivants.

## Boucle de run (Slice 0 jouable)

1. Entrer dans une arène. Le châssis se déplace ; l’arme auto-fire sur l’ennemi le plus proche.
2. Des vagues de machines spawnent et poursuivent le joueur.
3. Les ennemis tués droppent des **gemmes d’XP** et, rarement, une **Nanoréparation** au sol.
4. Au level-up, le jeu se met en pause et propose 3 upgrades de run.
5. La run se termine à la mort du châssis (Game Over).
6. Les stats de run alimentent la sauvegarde persistante.

Contrôles : WASD, flèches, et ZQSD (AZERTY). Au level-up : clic ou **1 / 2 / 3**.

## Structure de build en run

Trois familles, distinctes :

- **Armes** — limitées à **2 max au départ**. Tir automatique.
- **Modules** — **2 max**. Équivalent des tomes de *Megabonk* : bonus de build passifs, pas des armes.
- **Objets** — issus des **coffres** et des **défis**. Bonus particuliers et effets loufoques.

### Raretés d’objets

Blanc, Vert, Bleu, Violet, Jaune. Coût de déblocage et prérequis **croissants**.

Environ **10 Objets Uniques** late-game : conditions absurdes, effets déjantés. **1 seul Unique max par run**.

## Économie (2 monnaies + XP persistante)

### XP persistante

Maîtrise d’armes et de châssis, conservée entre les runs. Toujours gardée même en cas de mort après 10:00.

**Armes**

- Chaque arme conserve son XP entre les runs.
- Toutes les armes partagent un **niveau max fixe** (cap commun). Atteindre ce cap débloque les **bonus partagés** de l’arme sur tout le compte.
- Ensuite s’ouvre l’**Overclock** infini : **+1 % dégâts par niveau**, sans plafond.
- **Paliers visuels néon** aux caps ronds (Overclock).

**Châssis**

- Chaque châssis gagne de l’XP persistante : **stats de base** + **bonus partagés** sur le compte.
- Au **niveau max**, son **skill signature** devient utilisable par **tous les autres châssis**.

**Dégressivité par palier**

L’XP persistante baisse fortement si l’on farme un palier trop bas par rapport au palier visé. \(\Delta\) = écart de palier.

\[
M(\Delta) = \frac{1}{1 + 2.5 \cdot \Delta^2}
\]

Objectif : pousser le joueur vers le palier le plus haut qu’il peut tenir, sans bloquer un farm de confort trop rentable.

### Scraps (temporaires en run)

Droppés par les ennemis et les mini-boss. Servent à ouvrir des **coffres à la Megabonk**, au coût croissant. Les coffres donnent des **objets**. Les Scraps ne persistent pas hors run.

### Crédits (persistants hors-run)

Lootés **à partir de 10:00**, notamment sur les mini-boss (~50 %). Servent à :

- acheter les nouvelles armes / modules / objets débloqués via l’**onglet Tâches** ;
- les **gros achats méta**.

## Formules mathématiques de référence

### XP en run

Calibrée sur 20 min, cible **~35–45 niveaux**.

\[
\mathrm{XP}(L) = \lfloor 10 + 8 \cdot (L - 1) + 1.8 \cdot (L - 1)^2 \rfloor
\]

Repères : L1 → 10, L5 → 70, L10 → 227, L20 → 811.

### Coût des coffres Scraps

\(n\) = nombre de coffres déjà ouverts dans la run.

\[
\mathrm{Cost}(n) = \mathrm{roundTo5}(25 \cdot 1.45^n)
\]

`roundTo5` arrondit au multiple de 5 le plus proche.

### XP persistante armes

\[
\mathrm{XP_{arme}}(L) = \lfloor 200 \cdot L^{1.6} \rfloor
\]

Overclock (k = niveau d’Overclock) :

\[
\mathrm{XP_{overclock}}(k) = \lfloor 1000 \cdot 1.15^k \rfloor
\]

Dégressivité :

\[
M(\Delta) = \frac{1}{1 + 2.5 \cdot \Delta^2}
\]

## Loots et perks au sol en run

### Nanoréparation (Slice 0)

Loot **aléatoire au sol** à la mort d’un ennemi. Ce n’est **pas** un upgrade de level-up.

- Faible probabilité, configurable dans `src/data/`.
- Visuel distinct des gemmes d’XP : croix / losange vert néon pulsant.
- Au ramassage : soigne le châssis **sans dépasser `maxHp`**.
- Collecte au contact (même rayon de ramassage que les gemmes).

### Perks temporaires lâchés par les mobs (jalons suivants)

- Boost vitesse
- Boost cadence
- Boost Scraps (effet casino / jackpot)
- Bouclier
- **Joker** (rare) — **non aspiré** par l’aimant à XP. Effets possibles :
  - les perks précédents **doublés**, ou
  - **Apocalypse** : spawn décuplé + gros gain, ou
  - **Le Démon** : boss invincible façon Boucher de Diablo, ou
  - **Médoc mystère** : effet psychédélique + contrôles modifiés + tremblements pendant 1 min.

## Événements temporaires dynamiques en run

Pendant la phase 0:00 → 10:00 (et éventuellement après) :

- **Tempête d’éclairs** — dégâts aux ennemis **et** au joueur.
- **Panne des lasers**
- **Gravité changeante**

## Map vivante, tours et coffres de défi

- Map post-apo avec **obstacles** utilisables pour kiter / se sauver. Ils **gênent aussi** le joueur.
- **Tours spéciales** : rester vivant **proche de la tour** pendant sa charge pour gagner un objet de sa pool.
- **Coffres de défi** (récompense = objet) :
  - horde marquée à éliminer ;
  - 0 dégât pendant 30–60 s ;
  - ne pas dasher pendant 30–60 s ;
  - atteindre un coffre éphémère avant disparition ;
  - tuer un mob doré fuyard.

## Skills actifs et méta-progression

### Skills actifs

Équipables sur **1-2-3**. Achat méta pour les préparer / upgrader. Le skill signature d’un châssis est débloqué pour tous au niveau max de ce châssis.

### 4 gros achats méta

Chacun a des upgrades internes (ex. slots / capacité) :

1. **Atelier d’armes** — mods lootés sur les boss, selon les armes débloquées.
2. **Atelier de modules** — même principe pour les modules.
3. **Casier** — bannir armes / modules / objets de sa pool.
4. **Compagnon** — feature dédiée plus tard.

### Onglet Tâches / Quêtes guidé

Affiche toujours les **3 prochains déblocages atteignables** (Arme / Module / Objet `???`) avec barre / compteur de progression.

## Progression persistante (cœur du jeu)

### En run (Slice 0)

Boucle survivors-like : XP de run → level-up → choix parmi 3 upgrades temporaires (dégâts, cadence, vitesse, PV, collecte, multi-tir). Le soin vient de la **Nanoréparation au sol**, pas du tirage de level-up.

### Paliers de difficulté

- Les paliers se débloquent dans l’ordre. Passer au palier supérieur demande du skill, de la chance, ou du farm de maîtrises.
- Mini-boss de palier à 10:00, Gros Boss à 20:00 (voir rythme de run).

## Direction visuelle

### Greybox (Slice 0 et fondations)

- Arène sombre industrielle, grille néon.
- Formes géométriques distinctes et lisibles : châssis, ennemis, projectiles, gemmes d’XP, Nanoréparation.
- Caméra centrée sur le joueur.
- Feedback immédiat de hit et de mort.
- HUD minimaliste : PV, XP, niveau, chrono, kills.

### Cible

- Châssis et drones silhouettés, matériaux métal / câbles / optiques.
- Néons cyan / ambre / magenta sur fond d’usine morte.
- Lasers, arcs électriques, impacts lisibles même en swarm.
- Paliers visuels néon d’Overclock aux caps ronds.
- UI d’atelier / hangar pour la meta (armes, châssis, paliers, tâches).

## Hors-scope v1

- Multijoueur, coop, classements en ligne.
- Éditeur de niveaux, campagnes narratives longues, cinématiques.
- Craft complexe, inventaire à grilles.
- Plus de 3 armes / 3 châssis / 3 familles d’ennemis avant que la meta persistante soit solide.
- Audio final, localisation multi-langue, succès Steam, boutique.
- Pathfinding avancé, physique ragdoll, 3D.
- Compte cloud hors structure de save déjà versionnée pour Steam Cloud.
- **Housing** (hangar / atelier cyber comme gold sink) : idée **post-v1**, mise de côté pour se concentrer sur la core loop.

La v1 vise : une run survivors-like solide jusqu’à 20 min, 3 armes avec XP persistante + Overclock, 3 châssis avec bonus partagés, plusieurs paliers avec XP dégressive, économie Scraps / Crédits, build Armes / Modules / Objets, save locale migrable.
