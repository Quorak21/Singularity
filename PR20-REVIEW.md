# PR #20 — Review et stabilisation

Rapport destiné au bot en charge de la suite. Vocabulaire Singularity uniquement.

Périmètre : code jouable après timer 20 min, formations, Scraps, coffres à Scraps et Condensateur. Correctifs dans cette PR. Run toujours lançable en 1 clic.

## Verdict

Le jeu était lançable et les 227 tests passaient. La review a trouvé des fuites de maîtrise en cours de run, une pause instable, des collisions trop justes pour les Élites à venir, un fallback de formation trop permissif, des i-frames de dash trop courtes, et du code dupliqué / coûteux. Ces points sont corrigés. `npm run lint`, `npm run typecheck`, `npm test` (239 tests) et `npm run build` passent.

## Bugs et failles corrigés

### Maîtrise persistante appliquée trop tôt

Les niveaux de maîtrise gagnés **pendant** la run ne doivent pas changer les stats de combat avant la run suivante. Les slots sont déjà figés au lancement. Ce n’était pas vrai partout :

- une arme équipée au level-up prenait les bonus partagés **live** (ex. Impulsion passe Nv 9 → 10, l’Arc Tesla pris ensuite recevait `+3 %` dégâts alors que l’Impulsion de départ restait à l’ancienne valeur) ;
- Bastion Nv 9 qui atteignait Nv 10 en run commençait à régénérer, sans recalcul des PV max ;
- la Nanoréparation lisait aussi les bonus live.

Correctif : `sharedBonuses` et `masteryAtRunStart` restent la source de vérité jusqu’à la fin de run. Les cheats `F2` continuent de recaler ces snapshots. La pause affiche les bonus **appliqués**, plus les bonus live.

### Pause `Tab` reconstruite à chaque frame

`showPause` vidait et reconstruisait le panneau 60 fois par seconde. Le bouton **Reprendre** était instable. L’overlay n’est plus reconstruit tant que la pause reste ouverte. Les cheats `F2` en pause rafraîchissent toujours le panneau.

### Collisions trop justes pour les Élites

Les requêtes contact / projectiles utilisaient un rayon max ennemi figé à `16`. Un ennemi plus large près d’une frontière de cellule du hash spatial pouvait être ignoré. Le rayon suit maintenant le plus grand ennemi **vivant**, mis en cache au rebuild du hash. Les Drones Orbitaux passent aussi par le hash.

### Formations avant déblocage

Si aucune formation n’était encore débloquée, le directeur retombait sur la première formation de la liste. Une formation n’est plus tirée tant qu’aucune n’est éligible. Le test de formation groupée utilise désormais `65 s`, premier instant d’Essaim / Escouade.

### Spawn sans position sûre

Le fallback de spawn pouvait renvoyer un point encore trop proche de l’exo-squelette. Le flux de fond n’achète plus l’unité si aucune position sûre n’existe, et ne dépense pas le budget. Le spawn manuel `F2` conserve un dernier recours pour rester utilisable.

### Coffre de remplacement

Après ouverture, le replacement pouvait théoriquement échouer et laisser moins de 3 coffres. Un remplissage jusqu’à `SCRAP_CHEST_COUNT` est retenté.

### Nanoréparation à PV max

Le popup affichait le soin théorique même si les PV étaient déjà au max. Seul le soin réel est affiché.

### I-frames de dash trop courtes

Le GDD donne l’invulnérabilité pendant toute la durée du dash. `dashing` passait à faux sur la dernière frame de mouvement, avant contact / projectiles / laser / zone. Les i-frames restent actives jusqu’au tick suivant.

Pendant le dash, un ennemi au contact pose maintenant son cooldown de `650 ms` sans infliger de dégâts, pour éviter une salve au premier tick vulnérable.

### Victoire 20:00 et empilement

`FIXED_DT * 1000` accumulait un reliquat flottant : la victoire naturelle demandait 72 001 ticks. Le seuil accepte désormais ce reliquat.

Deux ennemis au même point ne se séparaient pas (`d2 === 0`). Ils se poussent maintenant, sans propulsion hors échelle.

### Game Over, Tab, sauvegarde

Le Game Over gèle FX, lasers, chaînes et zones comme la victoire. `Tab` ne bloque plus le focus clavier hors run. Une save `schemaVersion: "1"` (chaîne) n’est plus écrasée. Le choix d’upgrade au clavier ne simule plus un tick de combat sur la même frame.

## Code redondant, mort, perf

- `nextId` et le clamp d’arène étaient recopiés dans simulation, spawn, coffres, FX et zones. Centralisés dans `src/engine/ids.ts` et `src/engine/arenaClamp.ts`.
- Aimant / durée de vie des gemmes, Scraps et Nanoréparation : une seule boucle `updateMagnetLoot`.
- `HIT_FLASH_MS`, alias mort de `HIT_TINT_MS`, retiré.
- Prompt coffre : `formatScrapChestPrompt` partagé data / UI / rendu.
- Plafonds : gemmes `280`, Scraps `160`, Nanoréparation `24`, zones Brouilleur `48`.
- Régénération et Nanoréparation ne recalculent plus `computeSharedBonuses` à chaque frame.
- `refreshSupportAuras` : un passage après mouvement / séparation, plus les morts et le spawn. Plus de refresh avant le déplacement.
- Grille d’arène dessinée une fois dans l’espace monde. Hexagones / octogones du rendu réutilisent un buffer.
- Exports morts retirés : bonus vides, `scrapChestInteractReach`, `createDefaultChassisProgress`, champ `heal` de Nanoréparation, CSS `.bonus-line`.
- Formations : IDs `scrapDrone` / `shooter` via constantes. Libellés de paliers Hangar lus depuis les constantes de data.
- Une seule formule de durée de vie d’Impulsion. `playerIgnoresDamage` partagé entre contact, laser, projectiles et zones.

## Vérifications

- `npm run lint`
- `npm run typecheck`
- `npm test` — 239 tests, dont `tests/reviewPr20.test.ts`
- `npm run build`
- Navigateur `http://127.0.0.1:5173` : titre, Hangar, Jouer, pause `Tab` + **Reprendre**, `F2` `+200 Scraps`, Game Over, **Rejouer** (Scraps remis à 0)

Le test spawn « Sniper / flux de masse 01:30–02:00 » simule 120 s de run. Timeout porté à 15 s pour éviter un faux échec ; le scénario est inchangé.

## Risques restants (hors correctif immédiat)

À traiter dans les PR suivantes, sans bloquer la slice actuelle :

1. **PR #21 Élites** — plus grosses et plus fortes. Les collisions suivent déjà le rayon vivant. Vérifier séparation, spawn sûr (`+72`) et lisibilité greybox dès que le rayon élite dépasse nettement `16`.
2. **Relais sans `maxAlive`** — voulu par le GDD. En run 20 min, beaucoup de pylônes non tués saturent `MAX_ENEMIES` (220) et le coût des auras. À surveiller avant mini-boss / Gros Boss.
3. **Mini-boss 10:00 / Gros Boss 20:00** — `MINI_BOSS_TIME_MS` est déjà en data, aucun spawn boss. La victoire à 20:00 reste le placeholder de clear. Un level-up pile à 20:00 est absorbé par la victoire. Le marqueur HUD reste en CSS `50 %`.
4. **Tick de zone Brouilleur** — le timer de tick est conservé en sortant brièvement de la zone (test existant). Ce n’est pas une fuite, mais un dash qui se termine encore dans la zone peut reprendre le tick tout de suite.
5. **Maîtrise en pause** — les lignes `Nv X` montrent la progression persistante live ; les dégâts / PV / bonus partagés restent ceux du début de run, sauf cheat `F2`.
6. **Données modules** — `MODULE_UPGRADE_POOLS` et `MODULE_RARITY_MULTIPLIERS` sont vides / réservés. Ne pas les brancher avant la Slice 2.
7. **Loot au sol** — durée 20 s. Les plafonds évitent une croissance sans borne si le joueur ignore le loot en fin de run.

## Fichiers touchés

Moteur : `simulation.ts`, `spawn.ts`, `chests.ts`, `spatial.ts`, `jammer.ts`, `fx.ts`, `input.ts`, `ids.ts`, `arenaClamp.ts`.  
Data : loot, coffres, gemmes, zones, exports.  
Save : `schema.ts`, `storage.ts`.  
UI / rendu / boucle : `main.ts`, `overlay.ts`, `format.ts`, `renderer.ts`.  
Tests : `tests/reviewPr20.test.ts`, `tests/spawn.test.ts`, `tests/save.test.ts`, `tests/input.test.ts`.  
Docs : `JOURNAL.md`, `README.md`, ce rapport.

## Consigne pour la PR #21

Garder la run lançable en 1 clic. Ajouter l’Élite d’abord dans `src/data/`. Réutiliser le hash spatial et le rayon max vivant. Ne pas réintroduire de bonus de maîtrise live en cours de run. Relire uniquement la section Élites de `GDD.md` en cas de doute.
