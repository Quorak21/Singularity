# PR #40 — Review et stabilisation

Rapport destiné au bot en charge de la suite. Vocabulaire Singularity uniquement.

Périmètre : code jouable après Anomalie gravitationnelle, sauvegarde protégée, feedback de hit, Tour radio, Terminaux de défi, perks au sol, Jackpot et Joker. Correctifs dans cette PR. Run toujours lançable en 1 clic.

## Verdict

Le jeu était lançable. La review a trouvé un spawn du Démon collé à l'exo près du bord, des armes qui vidaient leurs tirs sur un chasseur invincible, un Jackpot et des Scraps de boss perdus à la Victoire, un Zéro dégât masqué par la Nanoréparation ou le Bouclier, une charge de Tour radio à travers un mur, un **E** volé par un coffre pendant le Coffre éphémère, des Scraps de défi hors arène, et des structures de map qui se superposaient. Ces points sont corrigés.

## Bugs et failles corrigés

### Démon trop près du bord

Le spawn à 600 px était clampé dans l'arène. Près du bord, Le Démon apparaissait à quelques dizaines de pixels et touchait tout de suite.

Correctif : plusieurs essais d'angles aléatoires, direction du centre seulement en secours, distance minimale 280 px. Contact immédiat impossible au spawn.

### Armes aspirées par Le Démon

Impulsion, Arc Tesla et Drones ciblaient Le Démon, invincible. Les projectiles étaient consommés pour 0 dégât.

Correctif : Le Démon est ignoré par le ciblage, les chaînes, les drones et les projectiles joueur.

### Victoire, Jackpot et Scraps au sol

La mort du Noyau Oméga figeait la run avant le ramassage. Les Scraps du boss, le Jackpot encore en cours et le loot au sol n'entraient pas dans le total. Le Démon restait affiché.

Correctif : en fin de run, Jackpot soldé, Scraps au sol crédités, issues Joker et Démon retirés. Si Le Démon est encore en chasse à la Victoire, la récompense de survie est accordée. Un ramassage de loot suit aussi les kills de Tempête d'éclairs.

### Zéro dégât masqué

La Nanoréparation est ramassée avant le contact. Un soin puis un hit sur le même tick pouvaient laisser les PV au-dessus du snapshot. Un hit entièrement absorbé par le Bouclier ne baissait pas les PV.

Correctif : le défi échoue dès qu'un hit est réellement appliqué, Bouclier compris. Dash et `F1` restent sans effet.

### Tour radio à travers un mur

La charge ne regardait que la distance. Un mur dans le rayon permettait de charger à couvert.

Correctif : ligne de vue exigée, comme pour les coffres et les terminaux. Pas de charge si l'exo est déjà à 0 PV.

### E et Coffre éphémère

Un coffre à Scraps plus proche volait **E**, même à 0 Scrap.

Correctif : pendant ce défi, le coffre éphémère à portée passe en premier.

### Plafond d'ennemis et défis

Le Mob doré et la Horde marquée s'ajoutaient au-delà de `MAX_ENEMIES` et bloquaient ensuite le directeur.

Correctif : ces unités de défi ne comptent plus dans le plafond.

### Scraps de défi hors arène

La gerbe de réussite n'était ni clampée ni poussée hors obstacles.

Correctif : même pose que Jackpot / Démon, centralisée.

### Structures superposées

Tours radio, Terminaux, coffres et coffre éphémère pouvaient partager le même point. La Horde marquée ignorait les zones d'exclusion radio / terminal.

Correctif : écart minimal entre structures ; spawn de horde et Mob doré via le placement sûr des ennemis.

### Cheats F2 qui fuyaient

Un Jackpot forcé ou une issue Joker forcée restaient actifs si le cadeau expirait, puis s'appliquaient au drop suivant.

Correctif : le forçage est oublié dès qu'il n'y a plus de cadeau correspondant au sol.

### Contact du Démon trop fort en fin de run

Le Démon subissait le scaling temporel des dégâts (~32 → 74 à 20:00).

Correctif : scaling de palier seulement, comme les boss.

## Code redondant, mort, perf

- Helpers morts retirés : `perkGroundFade`, `perkTimerRingRatio`, `nextPerkId`, `JOKER_PERK_RADIUS`.
- Gerbes de Scraps Jackpot / Démon / défi : une seule pose `spawnScrapBurst`.
- Identifiant Démon lu via `isDemonEnemy` dans gravité et Tempête.

## Vérifications

- `npm run lint`
- `npm run typecheck`
- `npm test` — tests de régression thématiques, Démon, défis, Tempête et plafond Tireur
- `npm run build`
- Navigateur `http://127.0.0.1:5173` : titre, Hangar, Jouer, pause `Tab` + **Reprendre**

## Risques restants (hors correctif immédiat)

À traiter dans les PR suivantes, sans bloquer la slice actuelle :

1. **Relais sans `maxAlive`** — voulu. Apocalypse (plafond 350) accentue la saturation. Le Tireur reste plafonné à 22 simultanés.
2. **Arc Tesla / Drones Orbitaux à travers les obstacles** — voulu depuis la PR #26.
3. **Placeholders modules** — réservés à la Slice 2.
4. **Tick de zone Brouilleur** — inchangé depuis PR #20.
5. **Horde marquée après échec** — les chasseurs restent, démarqués. L'échec reste sans pénalité de Scraps.
6. **SFX coffre + succès** — Tour radio et défi jouent encore le son d'ouverture de coffre avec leur cue dédiée.

## Fichiers touchés

Moteur : `simulation.ts`, `joker.ts`, `jackpot.ts`, `perks.ts`, `challengeTerminal.ts`, `radioTower.ts`, `chests.ts`, `spawn.ts`, `gravity.ts`, `events.ts`, `scrapBurst.ts`.  
Data : arène, perks, Joker, notes de version.  
Tests : `tests/jokerDemon.test.ts`, `tests/challengeStability.test.ts`, `tests/endRunRewards.test.ts`, `tests/regression/`, `tests/releaseNotes.test.ts`.  
Docs : `JOURNAL.md`, ce rapport.

## Consigne pour la PR #41

Garder la run lançable en 1 clic. Ajouter les Crédits persistants d'abord dans `src/data/` puis la save. Élites ~30 % de lâcher 1 Crédit ; Mini-boss et Gros Boss 1 Crédit garanti au premier kill d'un palier. À la mort, Crédits, XP persistante et mods de la run restent acquis. Relire uniquement la section Crédits de `GDD.md` en cas de doute.
