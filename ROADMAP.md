# ROADMAP — Singularity

Jalons courts. Chaque PR doit rester jouable en 1 clic dans le navigateur.

Les systèmes encore à coder sont **documentés** dans `GDD.md`. Ils ne se codent qu’au jalon indiqué. L’historique des PR mergées est dans `JOURNAL.md`.

Ordre : **Slice 0** (core loop) → **Slice 1** (map / coffres / boss / events) → **Slice 2** (méta / tâches / ateliers / casier) → **Slice 3** (skills / uniques / compagnon).

Toutes les **10 PR** : une review et stabilisation, sur le modèle de la PR #10. Elle cherche les erreurs, les failles de gameplay, le code redondant ou mort, et ce qui n’est pas optimisé. Les correctifs restent dans cette PR. La run reste lançable en 1 clic.

Vocabulaire : uniquement les termes de Singularity. Les défis passent par des **Terminaux de défi**. Tout loot de run reste acquis.

## Slice 0 — Core loop

### PR #10 — Review et stabilisation Slice 0

- Review du code jouable après le roster de 5 archétypes
- Correctifs de stabilité : pénétration et portée d’Impulsion, spawn mural, ciblage Relais, zones du Brouilleur, flux de masse, pause level-up, loot, sauvegarde
- Run toujours lançable en 1 clic dans le navigateur

### PR #11 — XP persistante d’armes (cap 100)

- XP persistante par arme, formule `floor(80 * L^1.5)`, cap **100**
- 1 stat permanente tous les 10 niveaux (10, 20, …, 100), bonus partagés
- Save : progression d’armes écrite et relue

### PR #12 — Overclock infini

- Barre Overclock après le cap 100 : `floor(1000 * 1.15^k)`, +1 % dégâts / niveau
- Premier palier visuel néon au premier cap rond

### PR #13 — 2ᵉ châssis + XP de châssis (cap 100)

- 2ᵉ châssis, stats de base distinctes
- Sélection de châssis, montée de stats persistante jusqu’à 100
- 1 stat permanente tous les 10 niveaux

### PR #14 — 3ᵉ châssis + bonus partagés

- 3ᵉ châssis
- Premiers bonus de châssis partagés au compte
- Écran meta minimal (armes, châssis)

### PR #15 — 2 paliers + XP dégressive

- 2 paliers de difficulté, déblocage du palier 2
- Multiplicateur `1 / (1 + 2.5 * delta^2)`
- Save : paliers

### PR #16 — Lisibilité combat

- Feedback juice greybox+ : hits, morts, collecte, level-up, Nanoréparation, dash
- Densité d’ennemis plus haute sans casser les 60 FPS
- Premier polish HUD / overlay

## Slice 1 — Map, coffres, boss, events

### PR #17 — Timer de run 20 min

- Chrono jusqu’à 20:00, HUD du timer
- Fin de run à 20:00 même sans boss (placeholder de clear)

### PR #18 — Enrichissement des formations (20 min)

- Montée du flux de fond sur 20 min
- Formations enrichies : essaim, encerclement, escouade
- Mix Masse + spécialistes toujours lisible à 60 FPS

### PR #19 — Scraps au sol

- Drop de Scraps par les ennemis
- Compteur de Scraps en run, reset en fin de run

### PR #20 — Review et stabilisation

- Review du code jouable après Slice 0 complète, timer 20 min, formations et Scraps
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #21 — Coffres à Scraps

- Coffre ouvrable au coût `roundTo5(25 * 1.45^n)`
- Récompense : 1 objet placeholder

### PR #22 — Premier objet de coffre

- 1 objet data-driven, effet de run lisible
- Inventaire d’objets minimal en HUD

### PR #23 — Élites périodiques

- Élite = version plus grosse et plus forte d’un mob de **Masse** (Chasseur ou Tireur)
- Apparition périodique en run

### PR #24 — Mini-boss à 10:00

- Spawn du mini-boss de palier à 10:00
- S’il n’est pas tué, il reste sur la map jusqu’à 20:00

### PR #25 — Gros Boss à 20:00

- Gros Boss de fin de run
- Si le mini-boss vit encore : Mini-boss + Gros Boss en même temps
- Tout loot de run (Crédits, XP persistante, mods) reste acquis à la mort

### PR #26 — Obstacles de map

- Obstacles post-apo qui gênent le joueur et servent à kiter
- Collision simple, lisible en greybox

### PR #27 — Event : tempête d’éclairs

- Event temporaire : dégâts ennemis **et** joueur
- Télégraphe visuel

### PR #28 — Event : panne des lasers

- Event temporaire qui coupe / altère les tirs laser

### PR #29 — Event : gravité changeante

- Event temporaire qui modifie le déplacement

### PR #30 — Review et stabilisation

- Review du code jouable après coffres, objets, élites, boss, obstacles et events
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #31 — Tour radio

- 1 tour radio : rester vivant proche pendant la charge → objet aléatoire de sa pool

### PR #32 — Terminal de défi : horde marquée

- Défi : éliminer une horde marquée, récompense = objet
- Les élites peuvent apparaître dans le défi

### PR #33 — Terminal de défi : 0 dégât reçu 30–60 s

- Défi de survie sans prendre de dégât

### PR #34 — Terminal de défi : pas de dash 30–60 s

- Défi : ne pas dasher

### PR #35 — Terminal de défi : coffre éphémère

- Atteindre un coffre avant disparition

### PR #36 — Terminal de défi : mob doré fuyard

- Tuer un mob doré qui fuit

### PR #37 — Perks au sol : vitesse, cadence, bouclier

- Drops temporaires distincts des gemmes et de la Nanoréparation

### PR #38 — Perk Scraps (jackpot)

- Boost Scraps à effet casino

### PR #39 — Joker

- Drop rare, **non aspiré** par l’aimant à XP
- Premier effet : doubler les perks précédents

### PR #40 — Review et stabilisation

- Review du code jouable après tour radio, Terminaux de défi, perks et premier Joker
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #41 — Joker : Apocalypse / Démon / Médoc

- Les 3 autres issues du Joker, une par sous-jalon si besoin de rester petit
- Apocalypse, Le Démon, Médoc mystère (1 min)

## Slice 2 — Méta, tâches, ateliers, casier

### PR #42 — Crédits persistants

- Élites : ~30 % de lâcher 1 Crédit
- Mini-boss et Gros Boss : 1 Crédit garanti au premier kill d’un palier, puis taux standard
- Save : solde de Crédits
- Mort : Crédits, XP persistante et mods de la run restent acquis

### PR #43 — Raretés Blanc → Vert

- Objets Blanc / Vert, coût de déblocage croissant

### PR #44 — Raretés Bleu → Violet → Jaune

- Suite des raretés, prérequis croissants

### PR #45 — 1er module

- 1 module, slot unique d’abord
- Effet passif de run

### PR #46 — 2ᵉ slot de module

- Plafond de **2 modules** en run au départ

### PR #47 — Onglet Tâches (guide visuel)

- Affiche 3 objectifs atteignables (Arme / Module / Objet `???`) avec barre de progression
- **Jamais un verrou** : toutes les conditions sont suivies en arrière-plan et débloquent même si l’entrée n’est pas dans les 3 tâches
- Achat en Crédits une fois les conditions remplies

### PR #48 — Atelier d’armes (achat méta)

- Gros achat méta, premier slot de mod
- Drop de mod sur boss selon armes débloquées

### PR #49 — Atelier d’armes : upgrades internes

- Slots / capacité supplémentaires

### PR #50 — Review et stabilisation

- Review du code jouable après Joker complet, Crédits, raretés d’objets, modules, Tâches et atelier d’armes
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

### PR #51 — Atelier de modules

- Même boucle que l’atelier d’armes, pour les modules

### PR #52 — Casier (ban de pool)

- Achat méta : bannir armes / modules / objets de sa pool
- Upgrades internes de capacité de ban

### PR #53 — 3ᵉ palier + scaling

- 3ᵉ palier si la dégressive et les maîtrises tiennent
- Roster de palier : Masse (Chasseur, Tireur) + spécialistes rares, scaling jusqu’au Gros Boss

## Slice 3 — Skills, uniques, compagnon

### PR #54 — Skill actif slot 1

- 1 skill équipable sur **1**, cooldown lisible
- Achat méta minimal pour le préparer

### PR #55 — Skills slots 2 et 3

- Skills sur **2** et **3**
- Upgrade méta des skills

### PR #56 — Skill signature de châssis

- Skill signature du châssis joué
- Au niveau 100 du châssis : signature utilisable par les autres châssis

### PR #57 — Premier Objet Unique

- 1 Unique late-game, condition d’obtention exigeante
- **1 Unique max par run**

### PR #58 — Pool d’Uniques (~10)

- Compléter la dizaine d’Uniques, effets déjantés, conditions absurdes

### PR #59 — Compagnon (socle)

- Achat méta Compagnon, présence en run, comportement simple
- Feature dédiée : le détail du kit compagnon se découpe ensuite

### PR #60 — Review et stabilisation v1

- Review du code jouable de la v1 après casier, 3ᵉ palier, skills, Uniques et Compagnon
- Correctifs : erreurs, failles de gameplay, code redondant ou mort, perf
- Run toujours lançable en 1 clic dans le navigateur

## Après la v1 jouable

### PR #61 — Packaging desktop (préparation Steam)

- Shell Electron ou Tauri
- Save JSON inchangée, prête pour Steam Cloud
- Branchement `steamworks.js` en stub local d’abord

### Hors code, post-core loop

- Intro légère en cases de BD : campagne, IA compagnon tuto, Singularité terminée, armoire à châssis
- Arc de biomes : village de campagne → désert → usine → base du boss ultime

Les PR suivantes (audio, succès, housing hangar / atelier cyber) n’ouvrent qu’après une core loop + meta persistante stables. Le **housing** reste hors v1.
