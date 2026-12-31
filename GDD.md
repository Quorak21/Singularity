# Singularity — Game Design Document

Document de référence. Court, actionnable, à faire évoluer avec les slices jouables.

Les décisions ci-dessous sont **validées**. Les jalons futurs (skills 1-2-3, ateliers, casier, compagnon, raretés, onglet Tâches) sont **documentés ici** et découpés dans `ROADMAP.md`. Ils ne sont pas encore implémentés. Les **Crédits persistants** sont en place.

## Vision

**Singularity** est un jeu d’action 2D top-down à vagues, fluide à 60 FPS même avec des centaines d’ennemis.

Univers post-apocalyptique cyber : robots, IA, Singularité. Arènes sombres et industrielles, néons lisibles, exo-squelettes, drones, lasers, arcs électriques.

Le joueur incarne un exo-squelette autonome. Les armes tirent toutes seules. Le skill vient du placement, du kiting, et des choix de build en run. La vraie profondeur est la **progression persistante** entre les runs.

Cible : jouable en 1 clic dans le navigateur à chaque PR, puis empaquetable pour Steam (Electron ou Tauri + `steamworks.js`, sauvegarde JSON prête pour Steam Cloud).

## Campagne, intro et biomes (hors code, post-core loop)

Hors implémentation actuelle. À traiter après la core loop :

- **Intro légère en cases de BD** : campagne, IA compagnon qui sert de tuto, Singularité terminée, armoire à exo-squelettes.
- **Arc de biomes** : village de campagne → désert → usine → base du boss ultime.

## Rythme et format d’une run (20 min max)

Une run dure **20 minutes maximum**. Tout ce qui est looté en run (**Crédits**, **XP persistante**, **mods**) est **définitivement acquis**, même en cas de mort.

| Temps | Contenu |
| --- | --- |
| **0:00 → 20:00** | Flux de fond, formations ponctuelles, élites périodiques, événements aléatoires. |
| **10:00** | **Mini-boss du palier**. S’il n’est pas tué, il **reste sur la map**. |
| **20:00** | **Gros Boss** de fin de run. Si le mini-boss vit encore : **Mini-boss + Gros Boss** en même temps. |

### Spawn hybride

Le directeur de spawn combine trois couches, configurables dans `src/data/` :

- **Flux de fond par budget** : le budget de **masse** s’accumule chaque seconde et augmente avec le temps de run. Chaque type de masse a un **coût budget** (Chasseur `1`, Tireur `3`). Le Chasseur n’a pas de plafond `maxAlive`. Le Tireur est plafonné à **22** simultanés. Les spécialistes rares ont un budget séparé et un coût lourd (Sniper `8`, Relais `8`, Brouilleur `8`), pour ne jamais bloquer le flux de masse.
- **Arrivée rapide des types** : le Tireur entre dès ~30–40 s pour que le mix Chasseur + Tireur soit lisible tout de suite. Le Sniper entre vers ~1 min. Le Relais entre vers ~1 min 15. Le Brouilleur entre vers ~1 min 30.
- **Formations ponctuelles** : essaim, encerclement, escouade, à intervalles réguliers, pour casser la monotonie du flux.

Les spécialistes rares ont un **budget lourd**. Sniper, Relais et Brouilleur n’ont pas de plafond `maxAlive` : s’ils ne sont pas détruits, ils s’empilent, dans la limite du budget spécialistes et du plafond global d’ennemis. Les Élites périodiques s’ajoutent à ce rythme. Mini-boss à **10:00**, Gros Boss à **20:00**.

### Roster de base (5 archétypes)

**Masse** (budget léger) — seuls types pouvant apparaître en **Élite** :

- **Chasseur** — pression de masse, poursuite au contact.
- **Tireur** — mi-distance, télégraphe court, projectile lent esquivable. Plafond de **22** Tireurs simultanés.

**Spécialistes rares** (budget lourd, jamais en Élite) :

- **Laser / Sniper** — trait de visée puis tir rapide en ligne. Sans plafond `maxAlive`.
- **Relais / Support** — pylône fixe, aura de soutien non cumulable (`-25 %` dégâts subis, `+15 %` vitesse) ; cible prioritaire. Un Relais ne se buffe pas lui-même ni un autre Relais. Sans plafond `maxAlive`.
- **Brouilleur / Zone** — octogone vert lime, mi-distance. Dépose des zones d’énergie temporaires au sol (télégraphe court puis phase active) : `8` PV toutes les `500 ms` et ralentissement `-25 %` non cumulable. Les dégâts de zone respectent le dash et le mode invincible de développement. Coût `8`, sans plafond `maxAlive`.

### Élites

Versions **plus grosses et plus fortes** des mobs de **Masse** (Chasseur, Tireur). Elles apparaissent **périodiquement** en run et dans les défis. Les spécialistes rares n’apparaissent jamais en Élite.

La run dure **20 minutes** avant l’arrivée du Gros Boss. Elle se termine à la mort de l'exo-squelette, ou à la destruction du **Noyau Oméga** apparu à **20:00**. Si le mini-boss vit encore, les deux boss restent sur la map. Le flux de fond monte jusqu’à 20:00. Les formations ponctuelles **Essaim**, **Encerclement** et **Escouade** cassent le rythme à intervalles réguliers. Le Tireur, le Sniper, le Relais / Support, le Brouilleur / Zone, le spawn hybride, les Élites périodiques et le mini-boss **Broyeur** sont déjà jouables.

## Boucle de run (Slice 0 jouable)

1. Entrer dans une arène. **Prototype** démarre avec **Impulsion**, **Volt** avec **Arc Tesla**, **Bastion** avec **Drones Orbitaux** (**1 exo-squelette = 1 arme de départ**). L'exo-squelette se déplace ; les armes agissent toutes seules.
2. Le flux de fond fait apparaître des **Chasseurs**, puis des **Tireurs**, puis des **Snipers**, puis des **Relais**, puis des **Brouilleurs** ; une formation ponctuelle peut lancer un **Essaim**, un **Encerclement** ou une **Escouade**.
3. Les ennemis tués droppent des **gemmes d’XP**, parfois des **Scraps**, et, rarement, une **Nanoréparation** au sol. Les gemmes et les Scraps restent au sol jusqu’au ramassage ; au-delà du seuil anti-lag, les tas fusionnent sans perte de valeur. La Nanoréparation disparaît après **20 s**.
4. Au level-up, le jeu se met en pause et propose 3 choix liés aux armes équipées (ou une nouvelle arme si un slot est libre).
5. La run se termine à la mort de l'exo-squelette (Game Over) ou à la destruction du **Noyau Oméga** (Victoire). Rejouer relance avec l'exo-squelette sélectionné.
6. Les stats de run alimentent la sauvegarde persistante.

Contrôles : WASD, flèches, et ZQSD (AZERTY). Au level-up : clic ou **1 / 2 / 3**. Shift-gauche : Dash dans la direction du mouvement, avec invulnérabilité pendant toute la durée du dash. Chaque ennemi a un cooldown de contact de `650 ms` ; plusieurs ennemis au contact infligent chacun leurs dégâts. Les projectiles, lasers et zones ne sont pas bloqués par un hit de contact récent. Un hit sur l’exo-squelette teinte le sprite, affiche le montant, pulse la barre de PV et applique un shake caméra léger (`3–5 px`, HUD fixe). **Tab** : pause et stats live (niveau persistant des armes équipées). **E** : ouvrir un coffre à Scraps à portée, uniquement si le coût actuel est payable. **M** : mute. Volume et mute sont dans le menu pause et sur l’écran titre, persistés hors sauvegarde. L'écran titre ouvre le **Hangar** (armes, exo-squelettes, bonus partagés) ; **Échap** ou **Retour** ramène au titre.

SFX greybox : sons courts synthétisés (oscillateurs, bruit, enveloppes), mix limité, pas de fichiers audio. L’audio final reste hors slice actuelle.

## Structure de build en run

Trois familles, distinctes :

- **Armes** — plafond de slots lié au niveau persistant de l'exo-squelette actif : `2 + floor(niveau / 25)` (2 aux niveaux 1–24, 3 dès 25, 4 dès 50, 5 dès 75, 6 au niveau 100). Tir automatique. Pas de niveau en run : uniquement le niveau de maîtrise persistante.
- **Modules** — même plafond de slots que les armes, dès leur arrivée. Bonus de build passifs, pas des armes. Conservent un niveau en run.
- **Objets** — issus des **coffres** et des **défis**. Bonus particuliers et effets loufoques. Conservent un niveau en run.

### Raretés

Cinq raretés, couleurs fixes :

| Rareté | Couleur | Stats distinctes sur une carte d’arme |
| --- | --- | --- |
| **Ordinaire** | Blanc | 1 |
| **Commun** | Vert | 1 |
| **Rare** | Bleu | 2 |
| **Épique** | Violet | 2 |
| **Légendaire** | Jaune | 3 |

Économie des bonus :

- **Armes et objets** : stats **brutes** (`+3` dégâts, `+40` portée, etc.). La cadence d’arme et la vitesse de rotation des Drones Orbitaux restent en `%`.
- **Modules** : multiplicateurs en `%` selon la rareté : **+5 % / +10 % / +15 % / +20 % / +25 %**.

### Raretés d’objets

Blanc, Vert, Bleu, Violet, Jaune. Coût de déblocage et prérequis **croissants**.

Environ **10 Objets Uniques** late-game : conditions absurdes, effets déjantés. **1 seul Unique max par run**.

### Level-up en run

Les 3 choix portent uniquement sur le build équipé : **au moins 1 nouvelle arme** tant qu’un slot est libre et qu’il reste une arme non équipée, puis chaque autre carte tire soit une autre nouvelle arme encore disponible (sans doublon), soit un upgrade d’une arme déjà possédée. Une fois toutes les armes du pool équipées, seuls des upgrades sont proposés. L’ordre des 3 cartes est mélangé. Chaque arme a ses propres stats de run. Les armes et les exo-squelettes n’ont **pas de niveau en run** : uniquement leur niveau de maîtrise persistante. Les modules et les objets conservent un niveau en run.

Une carte d’arme tire une rareté, puis `N` stats distinctes dans le pool de cette rareté. Un même tirage peut contenir au plus **2 cartes identiques** (même arme et même combinaison d’effets) ; jamais 3.

#### Impulsion

Le projectile vit assez longtemps pour parcourir la **portée** actuelle, y compris après un upgrade de portée.

| Rareté | Pool |
| --- | --- |
| Ordinaire | Dégâts `+3` |
| Commun | Dégâts `+4`, Portée `+40`, Vitesse projectile `+45`, Cadence `+8 %` |
| Rare | Dégâts `+6`, Portée `+50`, Vitesse projectile `+60`, Cadence `+10 %`, Projectiles `+1` |
| Épique | Dégâts `+8`, Portée `+80`, Vitesse projectile `+85`, Cadence `+15 %`, Projectiles `+1`, Pénétration `+1` |
| Légendaire | Dégâts `+12`, Portée `+100`, Vitesse projectile `+110`, Cadence `+18 %`, Projectiles `+2`, Pénétration `+1` |

#### Arc Tesla

| Rareté | Pool |
| --- | --- |
| Ordinaire | Dégâts `+3` |
| Commun | Dégâts `+4`, Portée `+35`, Cadence `+8 %` |
| Rare | Dégâts `+6`, Portée `+40`, Portée rebond `+30`, Cadence `+10 %`, Rebonds `+1` |
| Épique | Dégâts `+8`, Portée `+60`, Portée rebond `+45`, Cadence `+15 %`, Rebonds `+1`, Chaînes `+1` |
| Légendaire | Dégâts `+12`, Portée `+80`, Portée rebond `+60`, Cadence `+18 %`, Rebonds `+2`, Chaînes `+1` |

**Chaînes +1** : un éclair simultané supplémentaire part de l'exo-squelette vers une autre cible distincte à portée.

#### Drones Orbitaux

3ᵉ famille d’arme. **2 drones** de base orbitent autour de l'exo-squelette. Chaque drone inflige des dégâts **au contact**, avec un court cooldown par ennemi et un **léger recul** radial. Les ennemis peuvent se faufiler **entre** les drones : le cercle d’orbite n’est pas une barrière.

| Rareté | Pool |
| --- | --- |
| Ordinaire | Dégâts `+3` |
| Commun | Dégâts `+4`, Rayon d’orbite `+12`, Vitesse rotation `+10 %` |
| Rare | Dégâts `+6`, Rayon d’orbite `+16`, Vitesse rotation `+15 %`, Drones `+1` |
| Épique | Dégâts `+8`, Rayon d’orbite `+22`, Vitesse rotation `+20 %`, Drones `+1`, Taille `+3` |
| Légendaire | Dégâts `+12`, Rayon d’orbite `+28`, Vitesse rotation `+25 %`, Drones `+2`, Taille `+4` |

## Économie (2 monnaies + XP persistante)

Tout loot de run (Crédits, XP persistante, mods) reste acquis à la mort.

### XP persistante

Maîtrise d’armes et d'exo-squelettes, conservée entre les runs.

**Niveau max fixe = 100** pour les armes et les exo-squelettes. Progression calibrée ni trop rapide ni trop longue.

**1 stat permanente tous les 10 niveaux** : 10, 20, …, 100.

**Armes**

- Chaque arme conserve son XP entre les runs.
- Les armes et les exo-squelettes n’ont **pas de niveau en run**. Leur seul niveau est la maîtrise persistante (cap **100**). Les modules et les objets gardent un niveau en run.
- Cap commun **100**. Les stats permanentes (tous les 10 niveaux) sont des **bonus partagés** de l’arme sur tout le compte.
- Chaque kill donne de l’XP de maîtrise à **toutes les armes équipées** : Chasseur `8`, Tireur `15`, Sniper / Relais / Brouilleur `30`.
- Chaque arme gagne **+0,5 % dégâts** par niveau de maîtrise de 2 à 99, puis **+1 %** au niveau 100 (`+7 %` au niveau 15, `+50 %` au niveau 100), en plus des bonus partagés.
- Bonus partagés d’**Impulsion** : paliers impairs `+3 %` dégâts globaux ; paliers pairs `+3 %` portée globale.
- Bonus partagés d’**Arc Tesla** : paliers impairs `+2 %` cadence / rotation ; paliers pairs `+3 %` XP de run.
- Bonus partagés des **Drones Orbitaux** : paliers impairs `+2 %` vitesse de déplacement ; paliers pairs `+4 px` de ramassage.
- Au niveau 100 s’ouvre l’**Overclock** infini : **+1 % dégâts par niveau**, sans plafond.
- **Paliers visuels néon** aux caps ronds (Overclock).

**Exo-squelettes**

- Chaque exo-squelette gagne de l’XP persistante jusqu’au cap **100**, même courbe que les armes, sans Overclock.
- Pas de niveau d'exo-squelette en run : uniquement la maîtrise persistante.
- Chaque kill donne la même XP de maîtrise à l'exo-squelette actif : Chasseur `8`, Tireur `15`, Sniper / Relais / Brouilleur `30`.
- Bonus propre : **+0,5 % PV max** par niveau de 2 à 99, puis **+1 %** au niveau 100 (`+50 %` pile).
- Plafond de slots armes et modules : `2 + floor(niveau / 25)`, figé au début de run selon le niveau persistant de l'exo-squelette joué.
- **1 stat permanente tous les 10 niveaux** : bonus partagés défensifs / neutres sur le compte.
- **Prototype** : 100 PV, vitesse 210, dash 3 s, Impulsion. Paliers impairs `+5` PV max ; paliers pairs `-2 %` cooldown de dash.
- **Volt** : 85 PV, vitesse 235, dash 2,5 s, Arc Tesla. Paliers impairs `+3 %` réduction de dégâts (contact, projectile, laser, zone) ; paliers pairs `+2 %` vitesse, cumulable avec les Drones Orbitaux.
- **Bastion** : 135 PV, vitesse 190, dash 3,4 s, Drones Orbitaux. Paliers impairs `+0,2` PV/s de régénération passive ; paliers pairs `+3` PV de Nanoréparation.
- Au **niveau 100**, son **skill signature** devient utilisable par **tous les autres exo-squelettes**.

**Dégressivité par palier**

L’XP persistante baisse fortement si l’on farme un palier trop bas par rapport au palier visé. \(\Delta\) = écart de palier.

\[
M(\Delta) = \frac{3}{3 + 2 \cdot \Delta^2}
\]

Objectif : pousser le joueur vers le palier le plus haut qu’il peut tenir, sans bloquer un farm de confort trop rentable.

### Scraps (temporaires en run)

Droppés par les ennemis et les mini-boss. Servent à ouvrir des **coffres à Scraps** de Singularity, au coût croissant. L’ouverture est volontaire : le joueur appuie sur **E** à portée du coffre. Les coffres donnent des **objets**. Les Scraps ne persistent pas hors run. Le premier objet de coffre est le **Condensateur** : `+2` dégâts bruts sur toutes les armes, cumulable en run.

Drops actuels : Chasseur `35 %` → `2` Scraps, Tireur `50 %` → `4`, Sniper / Relais / Brouilleur `75 %` → `8`. Aimant et ramassage au contact du corps. Les Scraps restent au sol jusqu’au ramassage, comme les gemmes d’XP.

### Crédits (persistants hors-run)

Toujours acquis, même en cas de mort. Servent à :

- acheter les nouvelles armes / modules / objets dont les conditions de déblocage sont remplies ;
- les **gros achats méta**.

**Drops**

- **Élites** : ~**30 %** de chance de lâcher **1 Crédit** (à affiner avec l’équilibrage).
- **Mini-boss (10:00)** et **Gros Boss (20:00)** : **1 Crédit garanti** chacun au **premier kill** d’un palier, puis **taux standard** ensuite (évite le farm des bas paliers).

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

### XP persistante armes et exo-squelettes (cap 100)

Même courbe de référence pour armes et exo-squelettes, calibrée pour un cap à **100** (ni trop rapide, ni trop longue). \(L\) = niveau actuel, avant Overclock. Les exo-squelettes n'ont pas d'Overclock.

\[
\mathrm{XP_{maîtrise}}(L) = \lfloor 80 \cdot L^{1.5} \rfloor
\]

Repères : L1 → 80, L10 → 2 529, L50 → 28 284, L99 → 78 803. Cumul pour atteindre 100 ≈ 3,16 M XP de maîtrise (à affiner en playtest).

Overclock (k = niveau d’Overclock), armes uniquement, après le cap 100 :

\[
\mathrm{XP_{overclock}}(k) = \lfloor 1000 \cdot 1.15^k \rfloor
\]

Dégressivité :

\[
M(\Delta) = \frac{3}{3 + 2 \cdot \Delta^2}
\]

## Loots et perks au sol en run

### Nanoréparation (Slice 0)

Loot **aléatoire au sol** à la mort d’un ennemi.

- Faible probabilité (~**0,7 %** au kill), configurable dans `src/data/`.
- Délai minimum d’environ **12 s** entre deux drops.
- Visuel distinct des gemmes d’XP : croix / losange vert néon pulsant.
- Au ramassage : soigne **15 PV**, plus le bonus partagé de Bastion, sans dépasser `maxHp`.
- La régénération passive de Bastion s'applique à chaque tick tant que la run est en cours et que les PV sont > 0, sans dépasser `maxHp`. Pause, level-up, Victoire et Game Over gèlent cette régénération.
- Collecte au contact (même rayon de ramassage que les gemmes).
- Disparaît après **20 s** si elle n’est pas ramassée.

### Perks temporaires lâchés par les mobs

Drops rares au kill, plus fréquents sur les Élites et les boss. Plafond de **3** perks au sol. Ramassage au contact, sans **E**. Un même perk repris **rafraîchit** la durée, sans empiler l’effet. Un perk reste au sol **30 s** max, puis disparaît. Les gemmes d’XP et les Scraps ne despawnent jamais.

Déjà en jeu :

- **Surcharge moteur** : +40 % de vitesse de marche pendant 10 s
- **Cadence max** : +50 % de cadence pour toutes les armes pendant 10 s
- **Bouclier** : absorbe les prochains hits (30 % des PV max) pendant 12 s max
- **Jackpot** : plus rare que les 3 autres. Au ramassage, 3 rouleaux (Scraps / Rouage / Puce) pendant 1,5 s sans pause. Le résultat (symboles, palier, montant) reste 3 s, puis disparaît en fondu. Paliers Petit gain, Gros gain, JACKPOT (~5 %). Gerbe de Scraps au sol dès l'arrêt des rouleaux, montants liés au prix du coffre et au temps de run. Les Scraps ne despawnent jamais
- **Joker** : très rare (~4 % des drops de perk), **non aspiré** par l’aimant à XP. Au ramassage, une issue, bannière calme :
  - **Surpuissance** : 20 s, dégâts d’armes ×2, projectiles / Arc Tesla / Drones Orbitaux plus larges
  - **Apocalypse** : 20 s, spawn ×10, plafond d’ennemis relevé, kills ×3 XP et ×3 Scraps ; les fenêtres boss restent inchangées
  - **Le Démon** : 45 s, chasseur invincible. Survivre à la chasse est récompensé : Scraps et un objet, y compris si le Noyau Oméga tombe pendant la chasse. Mort = Game Over normal
  - **Médoc mystère** : 60 s, contrôles inversés, teinte lente, balancement doux, XP ×2
- Un second Joker tire une issue **pas encore active** et les issues **s’empilent**. Si les 4 sont déjà actives, celle au temps restant le plus court est prolongée. Chaque issue a son chrono HUD ; les bannières se suivent (~5 s chacune). Les événements dynamiques continuent ; Le Démon ignore recul, gravité et panne énergétique

## Événements temporaires dynamiques en run

Pendant la run, aléatoirement, sans répéter le même événement deux fois de suite :

- **Tempête d’éclairs** — dégâts aux ennemis **et** au joueur. Durée **22 s**.
- **Panne énergétique** — durée **12 s**. Coupe symétrique des armes à projectiles / énergie :
  - Joueur : **Impulsion** et **Arc Tesla** ne tirent plus. Les armes physiques restent actives (**Drones Orbitaux**, plus tard mêlée ou jet). Le **Dash** reste actif.
  - Ennemis : tirs du **Tireur**, visée / laser du **Sniper** (la visée en cours est annulée), projectiles en étoile du **Broyeur**, croix laser et spirale du **Noyau Oméga**. Les projectiles déjà en vol continuent. La croix laser active est suspendue pendant la panne.
  - Restent actifs : contact du **Chasseur**, charge physique du **Broyeur**, aura du **Relais**, zones du **Brouilleur**, déplacement / contact / frappes orbitales du **Noyau Oméga**.
- **Anomalie gravitationnelle** — durée **18 s**. **5 à 6 puits gravitationnels** apparaissent dans l’arène, hors obstacles, à au moins **220 px** de l’exo-squelette et espacés entre eux. Au moins **2** puits apparaissent entre **300** et **550 px** de l’exo-squelette. Chaque puits a un rayon d’attraction d’environ **420–480 px**. L’attraction est déjà nette dès l’entrée dans le rayon (~**50 %** de la force max au bord) et monte jusqu’à **100 %** près du centre, sans dégâts :
  - Attirés : exo-squelette, ennemis réguliers (**Chasseur**, **Tireur**, **Sniper**, **Brouilleur**, Élites), gemmes d’XP et Scraps au sol, projectiles en vol (joueur et ennemis).
  - Fixes : pylônes **Relais**, obstacles, coffres.
  - **Broyeur** et **Noyau Oméga** : attraction très faible.
  - L’attraction de l’exo-squelette est plafonnée à **70 %** de sa vitesse de marche, pour toujours pouvoir s’éloigner. Le **Dash** permet de sortir. Le déplacement respecte les obstacles et les bords d’arène.

Cadence : premier événement à **02:00**, puis toutes les **187 s** (départ à départ). Six événements sur 20 min, quelle que soit la combinaison 22 s / 12 s / 18 s. Aucun événement ne recouvre **10:00** ni **20:00**. Si le combat du Gros Boss dépasse 20:00, d’autres événements peuvent suivre. `F2` ne peut pas enchaîner un événement naturel juste après.

## Map vivante, tours radio et Terminaux de défi

- Map post-apo avec **obstacles** utilisables pour kiter / se sauver. Ils **gênent aussi** le joueur.
- **Tours radio** : structure fixe. Première apparition vers **03:00**, puis environ toutes les **4 min**, tant qu’il y a moins de **3** tours inachevées. Pas de spawn dans les **20 s** autour de **10:00** et **20:00** (report). Position hors obstacles, dans l’arène, à environ **500–900 px** de l’exo-squelette. Une tour inutilisée ou inachevée reste jusqu’à la fin de la run. Rester vivant dans un rayon d’environ **180 px** pendant **7 s**, avec une **ligne de vue** vers la tour, charge la tour et donne un objet aléatoire de sa pool (aujourd’hui le **Condensateur**). Sortir du rayon, ou perdre la ligne de vue, **remet la charge à 0**. Une tour terminée disparaît en fondu court, sans flash ; sa flèche hors champ et sa barre HUD disparaissent aussi. Elle ne compte plus dans le plafond de **3**. La charge n’ajoute aucun spawn extra : seuls les ennemis du directeur normal restent. Aucun ennemi ne spawn dans le rayon de charge plus **120 px**, ni dans la distance de sécurité de l’exo-squelette. La progression est lisible : anneau de charge épais, remplissage du cercle au sol, anneau de zone plus lumineux dans le rayon, barre HUD **Tour radio** avec le temps chargé. La tour reste active pendant les événements dynamiques ; l’Anomalie gravitationnelle ne la déplace pas.
- **Terminaux de défi** — distincts des coffres à Scraps et des Tours radio. Première apparition vers **05:00**, puis environ toutes les **4 min**, tant qu’il y a moins de **3** terminaux inutilisés. Pas de spawn dans les **20 s** autour de **10:00** et **20:00** (report). Position hors obstacles, à environ **500–900 px** de l’exo-squelette. Comme les Tours radio, pas de flèche hors champ ni de notice HUD à l’apparition. Aucun ennemi ne spawn dans le rayon du terminal plus **120 px**. Un terminal inutilisé reste jusqu’à activation ou fin de run. Activation volontaire avec **E** à proximité. Le terminal disparaît en fondu, que le défi réussisse ou échoue. Un seul défi actif, sans répétition immédiate du même type. Barre HUD : nom, objectif, chrono / progression.
  - **Horde marquée** : ~12–15 Chasseurs marqués, à éliminer en **25 s**.
  - **Zéro dégât** : ne subir aucun dégât pendant **15 s**.
  - **Pas de dash** : survivre **20 s** sans dasher.
  - **Coffre éphémère** : coffre gratuit à **400–600 px**, à ouvrir avec **E** avant **12 s**.
  - **Mob doré** : fuyard à **90 %** de la marche de l’exo-squelette, PV modérés, sans attaque, à détruire en **20 s**. Il évite les murs et obstacles, glisse le long des parois, et change de cap s’il reste coincé plus de **0,5 s**.
  - Seuls la horde marquée et le mob doré ajoutent des ennemis. Réussite : gerbe de Scraps scalée au temps de run + objet aléatoire de la pool (aujourd’hui le **Condensateur**), bannière **Défi réussi**. Échec : **Défi échoué**, sans pénalité. Dash et `F1` restent inchangés : `F1` n’achève pas un défi et ne le fait pas échouer tout seul.

## Skills actifs et méta-progression

### Skills actifs

Équipables sur **1-2-3**. Achat méta pour les préparer / upgrader. Le skill signature d’un exo-squelette est débloqué pour tous au niveau 100 de cet exo-squelette.

### 4 gros achats méta

Chacun a des upgrades internes (ex. slots / capacité) :

1. **Atelier d’armes** — mods lootés sur les boss, selon les armes débloquées.
2. **Atelier de modules** — même principe pour les modules.
3. **Casier** — bannir armes / modules / objets de sa pool.
4. **Compagnon** — feature dédiée plus tard.

### Onglet Tâches / Quêtes guidé

**Guide visuel uniquement**, jamais un verrou. Affiche les **3 objectifs atteignables** (Arme / Module / Objet `???`) avec barre / compteur de progression.

Toutes les conditions de déblocage sont suivies **en arrière-plan en permanence**. Une arme, un module ou un objet se débloque dès que ses conditions sont remplies, **même s’il n’est pas affiché** dans les 3 tâches.

## Progression persistante (cœur du jeu)

### En run (Slice 0)

Boucle de run : XP de run → level-up → 3 choix d’armes (nouvelle arme ou upgrade spécifique, avec rareté). Le soin vient de la **Nanoréparation au sol**.

### Paliers de difficulté

- Les paliers se débloquent dans l’ordre. Passer au palier supérieur demande du skill, de la chance, ou du farm de maîtrises.
- Mini-boss de palier à 10:00, Gros Boss à 20:00 (voir rythme de run).
- Roster de palier : Masse (Chasseur, Tireur) + spécialistes rares, spawn hybride.

## Direction visuelle

### Greybox (Slice 0 et fondations)

- Arène sombre industrielle, grille néon.
- Formes géométriques distinctes et lisibles : exo-squelettes, ennemis, projectiles, gemmes d’XP, Nanoréparation.
- Caméra centrée sur le joueur.
- Feedback immédiat de hit et de mort.
- HUD minimaliste : PV, XP, niveau, chrono, kills.

### Cible

- Exo-squelettes et drones silhouettés, matériaux métal / câbles / optiques.
- Néons cyan / ambre / magenta sur fond d’usine morte.
- Lasers, arcs électriques, impacts lisibles même en swarm.
- Paliers visuels néon d’Overclock aux caps ronds.
- UI d’atelier / hangar pour la meta (armes, exo-squelettes, paliers, tâches). Le Hangar Slice 0 affiche déjà armes, exo-squelettes et bonus partagés.
- Biomes cibles : village de campagne, désert, usine, base du boss ultime.

## Hors-scope v1

- Multijoueur, coop, classements en ligne.
- Éditeur de niveaux, campagnes narratives longues, cinématiques.
- Craft complexe, inventaire à grilles.
- Plus de 3 armes / 3 exo-squelettes avant que la meta persistante soit solide. Côté mobs : 5 archétypes de base par palier.
- Audio final, localisation multi-langue, succès Steam, boutique. Les SFX greybox actuels sont synthétisés en code (Web Audio) ; l’habillage audio définitif viendra plus tard.
- Pathfinding avancé, physique ragdoll, 3D.
- Compte cloud hors structure de save déjà versionnée pour Steam Cloud.
- Housing (hangar / atelier cyber comme gold sink)
- Intro BD, tuto IA compagnon, arc de biomes : hors code, après la core loop.

La v1 vise : une run solide jusqu’à 20 min, 3 armes avec XP persistante + Overclock, 3 exo-squelettes avec bonus partagés, plusieurs paliers avec XP dégressive, économie Scraps / Crédits, build Armes / Modules / Objets, save locale migrable.
