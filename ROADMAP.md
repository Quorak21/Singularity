# ROADMAP — Singularity

Jalons courts. Chaque PR doit rester jouable en 1 clic dans le navigateur.

Les systèmes listés après la PR #2 sont **documentés** dans `GDD.md`. Ils ne se codent qu’au jalon indiqué.

Ordre : **Slice 0** (core loop) → **Slice 1** (map / coffres / boss / events) → **Slice 2** (méta / tâches / ateliers / casier) → **Slice 3** (skills / uniques / compagnon).

## Slice 0 — Core loop

### PR #1 — Fondation + docs ✅

- `GDD.md`, `AGENTS.md`, `ROADMAP.md`
- Stack TypeScript strict, Vite, PixiJS, Vitest
- Slice 0 greybox : 1 châssis, 1 arme auto-fire, 1 ennemi poursuivant, vagues, gemmes d’XP, level-up 3 choix, HUD, titre, Game Over
- Save JSON `schemaVersion: 1` (stats de runs / kills / meilleur temps, structure prête pour la meta)

### PR #2 — Docs validées, lint, courbe d’XP, Nanoréparation

- `GDD.md` / `ROADMAP.md` : game design complet validé, jalons futurs découpés
- `oxlint` + `@cloudflare/oxlint-config` (`npm run lint`)
- Courbe d’XP de run quadratique : `floor(10 + 8*(L-1) + 1.8*(L-1)^2)`
- Nanoréparation en loot aléatoire au sol (plus un upgrade de level-up)

### PR #3 — 2ᵉ arme en run (plafond 2)

- 2 armes data-driven, tir auto
- Plafond de **2 armes** au départ
- Level-up peut proposer la 2ᵉ arme si le slot est libre

### PR #4 — 3ᵉ famille d’arme + sélection avant run

- 3ᵉ arme data-driven
- Écran de sélection d’arme avant la run
- Toujours 2 armes max équipées en run

### PR #5 — 2ᵉ ennemi lisible

- 2ᵉ ennemi : silhouette et pattern distincts
- Spawn mixte dans les vagues

### PR #6 — 3ᵉ ennemi lisible

- 3ᵉ ennemi, densité toujours tenable à 60 FPS

### PR #7 — XP persistante d’armes (cap commun)

- XP persistante par arme, formule `floor(200 * L^1.6)`
- Niveau max commun, bonus partagés au cap
- Save : progression d’armes écrite et relue

### PR #8 — Overclock infini

- Barre Overclock après le cap : `floor(1000 * 1.15^k)`, +1 % dégâts / niveau
- Premier palier visuel néon au premier cap rond

### PR #9 — 2ᵉ châssis + XP de châssis

- 2ᵉ châssis, stats de base distinctes
- Sélection de châssis, montée de stats persistante

### PR #10 — 3ᵉ châssis + bonus partagés

- 3ᵉ châssis
- Premiers bonus de châssis partagés au compte
- Écran meta minimal (armes, châssis)

### PR #11 — 2 paliers + XP dégressive

- 2 paliers de difficulté, déblocage du palier 2
- Multiplicateur `1 / (1 + 2.5 * delta^2)`
- Save : paliers

### PR #12 — Lisibilité combat

- Feedback juice greybox+ : hits, morts, collecte, level-up, Nanoréparation
- Densité d’ennemis plus haute sans casser les 60 FPS
- Premier polish HUD / overlay

## Slice 1 — Map, coffres, boss, events

### PR #13 — Timer de run 20 min

- Chrono jusqu’à 20:00, HUD du timer
- Fin de run à 20:00 même sans boss (placeholder de clear)

### PR #14 — Scraps au sol

- Drop de Scraps par les ennemis
- Compteur de Scraps en run, reset en fin de run

### PR #15 — Coffres Scraps (Megabonk)

- Coffre ouvrable au coût `roundTo5(25 * 1.45^n)`
- Récompense : 1 objet placeholder

### PR #16 — Premier objet de coffre

- 1 objet data-driven, effet de run lisible
- Inventaire d’objets minimal en HUD

### PR #17 — Mini-boss à 10:00

- Spawn du mini-boss de palier à 10:00
- Pas de Crédits lootables avant 10:00

### PR #18 — Portail d’extraction

- À la mort du mini-boss : portail
- Sortir = fin de run sécurisée ; rester = continuer

### PR #19 — Gros Boss à 20:00

- Gros Boss de fin de run
- Si le mini-boss vit encore : Mini-boss + Gros Boss en même temps

### PR #20 — Obstacles de map

- Obstacles post-apo qui gênent le joueur et servent à kiter
- Collision simple, lisible en greybox

### PR #21 — Event : tempête d’éclairs

- Event temporaire : dégâts ennemis **et** joueur
- Télégraphe visuel

### PR #22 — Event : panne des lasers

- Event temporaire qui coupe / altère les tirs laser

### PR #23 — Event : gravité changeante

- Event temporaire qui modifie le déplacement

### PR #24 — Tour spéciale

- 1 tour : rester vivant proche pendant la charge → objet de sa pool

### PR #25 — Coffre de défi : horde marquée

- Défi : éliminer une horde marquée, récompense = objet

### PR #26 — Coffre de défi : 0 dégât 30–60 s

- Défi de survie sans prendre de dégât

### PR #27 — Coffre de défi : pas de dash 30–60 s

- Défi : ne pas dasher (le dash arrive avec ce jalon s’il n’existe pas encore)

### PR #28 — Coffre de défi : coffre éphémère

- Atteindre un coffre avant disparition

### PR #29 — Coffre de défi : mob doré fuyard

- Tuer un mob doré qui fuit

### PR #30 — Perks au sol : vitesse, cadence, bouclier

- Drops temporaires distincts des gemmes et de la Nanoréparation

### PR #31 — Perk Scraps (jackpot)

- Boost Scraps à effet casino

### PR #32 — Joker

- Drop rare, **non aspiré** par l’aimant à XP
- Premier effet : doubler les perks précédents

### PR #33 — Joker : Apocalypse / Démon / Médoc

- Les 3 autres issues du Joker, une par sous-jalon si besoin de rester petit
- Apocalypse, Le Démon, Médoc mystère (1 min)

## Slice 2 — Méta, tâches, ateliers, casier

### PR #34 — Crédits persistants

- Loot de Crédits à partir de 10:00, ~50 % sur le mini-boss
- Save : solde de Crédits
- Mort après 10:00 sans extraction : perte des Crédits de la run (XP persistante conservée)

### PR #35 — Raretés Blanc → Vert

- Objets Blanc / Vert, coût de déblocage croissant

### PR #36 — Raretés Bleu → Violet → Jaune

- Suite des raretés, prérequis croissants

### PR #37 — 1er module (tome)

- 1 module, slot unique d’abord
- Effet passif de run

### PR #38 — 2ᵉ slot de module

- Plafond de **2 modules** en run

### PR #39 — Onglet Tâches (3 prochains déblocages)

- Affiche Arme / Module / Objet `???` avec barre de progression
- Achat du déblocage en Crédits une fois la tâche faite

### PR #40 — Atelier d’armes (achat méta)

- Gros achat méta, premier slot de mod
- Drop de mod sur boss selon armes débloquées

### PR #41 — Atelier d’armes : upgrades internes

- Slots / capacité supplémentaires

### PR #42 — Atelier de modules

- Même boucle que l’atelier d’armes, pour les modules

### PR #43 — Casier (ban de pool)

- Achat méta : bannir armes / modules / objets de sa pool
- Upgrades internes de capacité de ban

### PR #44 — 3ᵉ palier + scaling

- 3ᵉ palier si la dégressive et les maîtrises tiennent
- Scaling des vagues jusqu’au Gros Boss

## Slice 3 — Skills, uniques, compagnon

### PR #45 — Skill actif slot 1

- 1 skill équipable sur **1**, cooldown lisible
- Achat méta minimal pour le préparer

### PR #46 — Skills slots 2 et 3

- Skills sur **2** et **3**
- Upgrade méta des skills

### PR #47 — Skill signature de châssis

- Skill signature du châssis joué
- Au niveau max du châssis : signature utilisable par les autres châssis

### PR #48 — Premier Objet Unique

- 1 Unique late-game, condition d’obtention exigeante
- **1 Unique max par run**

### PR #49 — Pool d’Uniques (~10)

- Compléter la dizaine d’Uniques, effets déjantés, conditions absurdes

### PR #50 — Compagnon (socle)

- Achat méta Compagnon, présence en run, comportement simple
- Feature dédiée : le détail du kit compagnon se découpe ensuite

## Après la v1 jouable

### PR #51 — Packaging desktop (préparation Steam)

- Shell Electron ou Tauri
- Save JSON inchangée, prête pour Steam Cloud
- Branchement `steamworks.js` en stub local d’abord

Les PR suivantes (audio, succès, housing hangar / atelier cyber) n’ouvrent qu’après une core loop + meta persistante stables. Le **housing** reste hors v1.
