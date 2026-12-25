# ROADMAP — Singularity

Jalons courts. Chaque PR doit rester jouable en 1 clic dans le navigateur.

Les systèmes encore à coder sont **documentés** dans `GDD.md`. Ils ne se codent qu’au jalon indiqué. L’historique des PR mergées est dans `JOURNAL.md`.

Ordre : **Slice 0** (core loop) → **Slice 1** (map / coffres / boss / events) → **Slice 2** (méta / tâches / ateliers / casier) → **Slice 3** (skills / uniques / compagnon).

Toutes les **10 PR** : une review et stabilisation, sur le modèle de la PR #10. Elle cherche les erreurs, les failles de gameplay, le code redondant ou mort, et ce qui n’est pas optimisé. Les correctifs restent dans cette PR. La run reste lançable en 1 clic.

Vocabulaire : uniquement les termes de Singularity. Les défis passent par des **Terminaux de défi**. Tout loot de run reste acquis.

## Slice 0 — Core loop

Slice 0 jouable : exo-squelettes, armes, roster, maîtrise, Hangar, lisibilité combat. Les **2 paliers** se débloquent après le Gros Boss de palier 1.

## Slice 1 — Map, coffres, boss, events

### PR #15 — Timer de run 20 min

- Chrono jusqu’à 20:00, HUD du timer
- Fin de run à 20:00 même sans boss (placeholder de clear)

### PR #16 — Enrichissement des formations (20 min)

- Montée du flux de fond sur 20 min
- Formations enrichies : essaim, encerclement, escouade
- Mix Masse + spécialistes toujours lisible à 60 FPS

### PR #17 — Scraps au sol

- Drop de Scraps par les ennemis
- Compteur de Scraps en run, reset en fin de run

### PR #18 — Coffres à Scraps

- Coffre ouvrable au coût `roundTo5(25 * 1.45^n)`
- Récompense : 1 objet placeholder

### PR #19 — Premier objet de coffre

- 1 objet data-driven, effet de run lisible
- Inventaire d’objets minimal en HUD

### PR #20 — Review et stabilisation

- Review du code jouable après timer 20 min, formations, Scraps, coffres et premier objet
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #21 — Élites périodiques

- Élite = version plus grosse et plus forte d’un mob de **Masse** (Chasseur ou Tireur)
- Apparition périodique en run

### PR #22 — Mini-boss à 10:00

- Spawn du mini-boss de palier à 10:00
- S’il n’est pas tué, il reste sur la map jusqu’à 20:00

### PR #23 — Gros Boss à 20:00

- Gros Boss de fin de run
- Si le mini-boss vit encore : Mini-boss + Gros Boss en même temps
- Tout loot de run (Crédits, XP persistante, mods) reste acquis à la mort

### PR #24 — 2 paliers + XP dégressive

- 2 paliers de difficulté, déblocage du palier 2 après le Gros Boss de palier 1
- Multiplicateur `1 / (1 + 2.5 * delta^2)`
- Save : paliers

### PR #25 — Obstacles de map

- Obstacles post-apo qui gênent le joueur et servent à kiter
- Collision simple, lisible en greybox

### PR #26 — Event : tempête d’éclairs

- Event temporaire : dégâts ennemis **et** joueur
- Télégraphe visuel

### PR #27 — Event : panne des lasers

- Event temporaire qui coupe / altère les tirs laser

### PR #28 — Event : gravité changeante

- Event temporaire qui modifie le déplacement

### PR #29 — Tour radio

- 1 tour radio : rester vivant proche pendant la charge → objet aléatoire de sa pool

### PR #30 — Review et stabilisation

- Review du code jouable après élites, boss, paliers, obstacles, events et tour radio
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #31 — Terminal de défi : horde marquée

- Défi : éliminer une horde marquée, récompense = objet
- Les élites peuvent apparaître dans le défi

### PR #32 — Terminal de défi : 0 dégât reçu 30–60 s

- Défi de survie sans prendre de dégât

### PR #33 — Terminal de défi : pas de dash 30–60 s

- Défi : ne pas dasher

### PR #34 — Terminal de défi : coffre éphémère

- Atteindre un coffre avant disparition

### PR #35 — Terminal de défi : mob doré fuyard

- Tuer un mob doré qui fuit

### PR #36 — Perks au sol : vitesse, cadence, bouclier

- Drops temporaires distincts des gemmes et de la Nanoréparation

### PR #37 — Perk Scraps (jackpot)

- Boost Scraps à effet casino

### PR #38 — Joker

- Drop rare, **non aspiré** par l’aimant à XP
- Premier effet : doubler les perks précédents

### PR #39 — Joker : Apocalypse / Démon / Médoc

- Les 3 autres issues du Joker, une par sous-jalon si besoin de rester petit
- Apocalypse, Le Démon, Médoc mystère (1 min)

### PR #40 — Review et stabilisation

- Review du code jouable après Terminaux de défi, perks et Joker complet
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

## Slice 2 — Méta, tâches, ateliers, casier

### PR #41 — Crédits persistants

- Élites : ~30 % de lâcher 1 Crédit
- Mini-boss et Gros Boss : 1 Crédit garanti au premier kill d’un palier, puis taux standard
- Save : solde de Crédits
- Mort : Crédits, XP persistante et mods de la run restent acquis

### PR #42 — Raretés Blanc → Vert

- Objets Blanc / Vert, coût de déblocage croissant

### PR #43 — Raretés Bleu → Violet → Jaune

- Suite des raretés, prérequis croissants

### PR #44 — 1er module

- 1 module, slot unique d’abord
- Effet passif de run

### PR #45 — 2ᵉ slot de module

- Plafond de **2 modules** en run au départ

### PR #46 — Onglet Tâches (guide visuel)

- Affiche 3 objectifs atteignables (Arme / Module / Objet `???`) avec barre de progression
- **Jamais un verrou** : toutes les conditions sont suivies en arrière-plan et débloquent même si l’entrée n’est pas dans les 3 tâches
- Achat en Crédits une fois les conditions remplies

### PR #47 — Atelier d’armes (achat méta)

- Gros achat méta, premier slot de mod
- Drop de mod sur boss selon armes débloquées

### PR #48 — Atelier d’armes : upgrades internes

- Slots / capacité supplémentaires

### PR #49 — Atelier de modules

- Même boucle que l’atelier d’armes, pour les modules

### PR #50 — Review et stabilisation

- Review du code jouable après Crédits, raretés d’objets, modules, Tâches et ateliers
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #51 — Casier (ban de pool)

- Achat méta : bannir armes / modules / objets de sa pool
- Upgrades internes de capacité de ban

### PR #52 — 3ᵉ palier + scaling

- 3ᵉ palier si la dégressive et les maîtrises tiennent
- Roster de palier : Masse (Chasseur, Tireur) + spécialistes rares, scaling jusqu’au Gros Boss

## Slice 3 — Skills, uniques, compagnon

### PR #53 — Skill actif slot 1

- 1 skill équipable sur **1**, cooldown lisible
- Achat méta minimal pour le préparer

### PR #54 — Skills slots 2 et 3

- Skills sur **2** et **3**
- Upgrade méta des skills

### PR #55 — Skill signature d'exo-squelette

- Skill signature de l'exo-squelette joué
- Au niveau 100 de l'exo-squelette : signature utilisable par les autres exo-squelettes

### PR #56 — Premier Objet Unique

- 1 Unique late-game, condition d’obtention exigeante
- **1 Unique max par run**

### PR #57 — Pool d’Uniques (~10)

- Compléter la dizaine d’Uniques, effets déjantés, conditions absurdes

### PR #58 — Compagnon (socle)

- Achat méta Compagnon, présence en run, comportement simple
- Feature dédiée : le détail du kit compagnon se découpe ensuite

### PR #59 — Packaging desktop (préparation Steam)

- Shell Electron ou Tauri
- Save JSON inchangée, prête pour Steam Cloud
- Branchement `steamworks.js` en stub local d’abord

### PR #60 — Review et stabilisation v1

- Review du code jouable de la v1 après casier, 3ᵉ palier, skills, Uniques et Compagnon
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

## Après la v1 jouable

### Hors code, post-core loop

- Intro légère en cases de BD : campagne, IA compagnon tuto, Singularité terminée, armoire à exo-squelettes
- Arc de biomes : village de campagne → désert → usine → base du boss ultime

Les PR suivantes (audio, succès, housing hangar / atelier cyber) n’ouvrent qu’après une core loop + meta persistante stables. Le **housing** reste hors v1.
