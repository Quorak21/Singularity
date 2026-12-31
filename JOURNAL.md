# Journal — Singularity

Historique des PR mergées, de la plus récente à la plus ancienne.

## PR #41 — Crédits persistants

- **Crédits** : monnaie persistante. Les Élites ont **30 %** de lâcher **1 Crédit**. Mini-boss et Gros Boss : **1 Crédit garanti** au premier kill d’un palier, puis taux standard **30 %**
- Pickup cyan / teal, décalé de **16 px** des gemmes et des Scraps, jamais de despawn, attiré comme le reste du loot
- Les Crédits ramassés (et ceux encore au sol en fin de run) s’ajoutent au solde à la mort comme à la victoire, sans double compte
- Save `schemaVersion: 2` : migration depuis la v1 avec Crédits à **0**, progression intacte, clé `singularity.save` et backup inchangées
- HUD de run, Hangar / titre, écran de fin (`+N Crédits`). `F2` : **+10 Crédits**
- Version `0.2.01` (`prod.slice.iteration`, première itération de Slice 2)

## PR #40 — Review et stabilisation

- Review du code jouable après gravité, sauvegarde protégée, feedback de hit, Tour radio, Terminaux de défi, perks au sol, Jackpot et Joker
- Le Démon ne se clamp plus sur l'exo près du bord ; spawn minimal respecté ; armes et projectiles l'ignorent
- Victoire : Le Démon et les issues Joker sont retirés ; survie du Démon récompensée ; Scraps au sol et Jackpot encore en cours sont crédités
- Zéro dégât : un hit fait échouer le défi, y compris s'il est absorbé par le Bouclier ou masqué par une Nanoréparation
- Tour radio : la charge exige une ligne de vue, comme les coffres et les terminaux
- Coffre éphémère : **E** l'ouvre en priorité pendant ce défi
- Mob doré et Horde marquée hors plafond d'ennemis du directeur
- Scraps de défi / Jackpot / Démon restent dans l'arène et hors obstacles
- Tours radio, Terminaux, coffres et coffre éphémère respectent un écart minimal ; la Horde marquée respecte les zones d'exclusion
- Palier Jackpot / issue Joker forcés `F2` expirés ne fuitent plus sur le drop suivant
- Contact du Démon : scaling de palier seulement, sans multiplicateur temporel
- Tireur plafonné à **22** simultanés ; les plafonds globaux `MAX_ENEMIES` restent inchangés
- Bouclier : teinte, popup, recul et shake même si les PV ne bougent pas
- Spawn du Démon : essais d'angles aléatoires d'abord, direction du centre seulement en secours
- Zéro dégât : un hit reçu avant l'activation sur le même tick n'échoue plus le défi
- Tempête d'éclairs : gemmes et Scraps ne sont plus attirés deux fois sur le tick d'impact
- Tests de régression restaurés sous des noms thématiques
- Code mort retiré (helpers de fondu de perk, cycle d'ID inutilisé, rayon Joker doublon)
- Rapport : `PR40-REVIEW.md`
- Version `0.1.25` (`prod.slice.iteration`, itération de Slice 1)

## PR #39 — Retrait barre doublon

- La **Tour radio** n’affiche plus la barre de charge ambre sous le sprite : l’anneau de charge épais reste l’indicateur dans le monde
- Barre HUD **Tour radio** et temps chargé inchangés
- Version `0.0.39`

## PR #38 — Joker

- **Joker** : 5ᵉ perk au sol, très rare (~4 % des drops de perk). Même plafond de **3** cadeaux, **30 s** max au sol, ramassage au contact. **Non aspiré** par l’aimant à XP. Visuel : gros cadeau violet sombre, symbole `?`, halo doux
- Au ramassage, une issue parmi 4, bannière centrée calme (~**5 s**, puis fondu) avec le nom et une ligne : **Surpuissance** (**20 s**, dégâts ×2, projectiles / Arc Tesla / Drones plus larges, aura chaude), **Apocalypse** (**20 s**, spawn ×10, plafond **350**, kills ×3 XP et ×3 Scraps, fenêtres boss inchangées), **Le Démon** (**45 s**, chasseur invincible à ~85 % de la marche, contact lourd, Dash et `F1` protègent), **Médoc mystère** (**60 s**, contrôles inversés, teinte lente, balancement doux, XP ×2)
- Un second Joker tire une issue **pas encore active** ; les issues **s’empilent** (ex. Démon + Apocalypse). Si les 4 sont déjà actives, celle au temps restant le plus court est prolongée. Chaque issue a son chrono HUD compact, empilé à gauche sous les PV / XP ; la bannière d’annonce reste en haut au centre. Les bannières se suivent. Les événements dynamiques continuent ; Le Démon ignore recul, gravité, panne et dégâts. Si l’exo survit au Démon : Scraps ≈ **4** coffres + un objet de la pool. Mort : Game Over normal
- `F2` : **Spawn Joker** et **Joker : <issue>** (cycle, aléatoire par défaut)
- Version `0.0.38`

## PR #37 — Perk Scraps jackpot

- **Jackpot** : 4ᵉ perk au sol, plus rare (~15 % des drops de perk). Même plafond de **3** cadeaux, **30 s** max au sol, ramassage au contact. Visuel : gros cadeau doré, distinct des 3 autres
- Au ramassage : 3 rouleaux (Scraps / Rouage / Puce) pendant **1,5 s**, sans pause. Paliers **Petit gain** (courant), **Gros gain**, **JACKPOT** (~5 %). Le résultat (symboles, palier, montant) reste **3 s**, puis disparaît en fondu calme
- Ensuite, gerbe de Scraps autour de l'exo. Les Scraps restent au sol, fusion anti-lag inchangée. Montants liés au prix actuel du coffre (Petit ≈ 1 coffre, Gros ≈ 2–3, JACKPOT ≈ 5–6) et au scaling temporel des Scraps
- Popup `+N Scraps`, bannière calme (`Petit gain` / `Gros gain` / `JACKPOT !`), pièces dorées qui rebondissent, halo doux, sans flash
- `F2` : **Spawn Perk** cycle aussi le Jackpot ; **Forcer JACKPOT** pose un cadeau Jackpot et force le palier haut
- Version `0.0.37`

## PR #36 — Perks au sol

- **Perks au sol** : drops rares au kill, taux plus élevés pour les Élites et les boss, cooldown court, plafond de **3** cadeaux au sol. Trois perks : **Surcharge moteur** (+40 % de marche, **10 s**), **Cadence max** (+50 % de cadence pour toutes les armes, **10 s**), **Bouclier** (absorbe **30 %** des PV max, **12 s** max)
- Ramassage au contact, sans **E**. Un même perk repris rafraîchit la durée, sans empiler l’effet. Un perk reste **30 s** max au sol ; les **5** dernières secondes montrent un anneau qui se réduit et un fondu calme. Gemmes d’XP et Scraps ne despawnent jamais
- Visuel : gros cadeau distinct par couleur et icône, flottement et halo doux, dessiné au-dessus du loot avec un écart pour ne pas s’empiler. Bulle douce autour de l’exo pendant le Bouclier
- HUD : icônes des perks actifs et temps restant près des PV, popup court au ramassage. Dash et `F1` inchangés
- `F2` : **Spawn Perk** (cycle des 3 types). Boutons Terminal retirés. Restent Mini-boss, Gros Boss, temps et Scraps
- Version `0.0.36`

## PR #35 — Terminaux de défi

- **Terminaux de défi** : première apparition vers **05:00**, puis environ toutes les **4 min**, décalés du planning Tour radio (**03:00**). Plafond de **3** terminaux inutilisés. Pas de spawn dans les **20 s** autour de **10:00** et **20:00** (report). Position hors obstacles, dans l’arène, à environ **500–900 px** de l’exo-squelette
- Comme les Tours radio, pas de flèche hors champ ni de notice HUD à l’apparition. Aucun ennemi ne spawn dans le rayon du terminal plus **120 px**. Un terminal inutilisé reste jusqu’à activation ou fin de run
- Activation volontaire avec **E** à proximité, comme un coffre. Le terminal disparaît en fondu court, que le défi réussisse ou échoue. Un seul défi actif. Pas de répétition immédiate du même type
- Cinq défis data-driven : **Horde marquée** (~12–15 Chasseurs marqués, **25 s**), **Zéro dégât** (**15 s**), **Pas de dash** (**20 s**), **Coffre éphémère** (coffre gratuit à **400–600 px**, **12 s**), **Mob doré** (fuyard à **90 %** de la marche, sans attaque, **20 s**, anti-blocage murs / coins). Seuls la horde et le mob doré ajoutent des ennemis
- Visuel du terminal : sprite et invite **E**, sans cercle de zone au sol. Le rayon d’exclusion de spawn reste actif
- Réussite : gerbe de Scraps scalée au temps de run + objet aléatoire de la pool (aujourd’hui le **Condensateur**), bannière calme **Défi réussi**. Échec : **Défi échoué**, sans pénalité
- Dash et `F1` inchangés : les i-frames et l’invincibilité ignorent toujours les dégâts. `F1` ne saute pas le chrono, ne termine pas un défi et ne compte pas comme un dash. Un dash pendant **Pas de dash** fait échouer ce défi
- `F2` recentré : Mini-boss, Gros Boss, temps, Scraps, **Spawn Terminal** et **Défi : aléatoire**. Plus de boutons Tour radio, événements, maîtrise / Overclock ni Palier 2
- Version `0.0.35`

## PR #34 — Tour radio

- **Tour radio** : structure fixe post-apo. Première apparition vers **03:00**, puis environ toutes les **4 min**, plafond de **3** tours inachevées ; un spawn est sauté si le plafond est atteint
- Pas de spawn dans les **20 s** autour de **10:00** et **20:00** (report après la fenêtre). Position hors obstacles, dans l’arène, à environ **500–900 px** de l’exo-squelette
- Une tour inutilisée ou inachevée reste jusqu’à la fin de la run. Charge **7 s** dans un rayon d’environ **180 px** ; sortir **remet la charge à 0** (l’anneau et la barre redescendent sans flash)
- Récompense : objet aléatoire de la pool de la tour (aujourd’hui le **Condensateur**), même toast qu’un coffre, SFX de succès. Une tour terminée disparaît en fondu court ; flèche et barre HUD s’effacent, et elle ne compte plus dans le plafond de 3
- La charge n’ajoute aucun spawn extra : seuls les ennemis du directeur normal restent. Aucun ennemi ne spawn dans le rayon de charge plus **120 px**, ni dans la distance de sécurité de l’exo-squelette. La tour reste active pendant les événements ; l’Anomalie gravitationnelle ne la déplace pas
- Panneau `F2` recentré : Mini-boss, Gros Boss, temps, Scraps, événements dynamiques et Tour radio ; plus de boutons de spawn par unité
- Visuels greybox : mât radio, cercle au sol qui se remplit, anneau de zone plus lumineux dans le rayon, anneau de charge épais au-dessus des ennemis, flèches discrètes hors champ ; HUD **Tour radio détectée** puis barre **Tour radio** avec le temps chargé
- `F2` : **Spawn Tour radio** près du joueur, **Charger Tour radio** pour terminer tout de suite
- Version `0.0.34`

## PR #33 — Feedback de hit joueur

- Cause : la PR #15 avait remplacé le flash blanc par une teinte de `80 ms` trop faible ; les hits avant le contact perdaient une frame, et le micro-shake caméra restait trop discret
- Chaque dégât joueur : teinte rouge de l'exo-squelette ~`150 ms` avec fondu, recul court du sprite, popup rouge du montant, pulsation douce de la barre de PV
- Shake d'écran `10–14 px`, ~`250 ms`, offsets rapides avec fondu, scalé aux dégâts / PV max et plafonné à `14 px` ; la vue et le HUD tremblent ensemble via `translate3d` ; reset à 0 en pause, level-up et fin de run ; aucun shake en Dash ou `F1`
- Hits empilés : la teinte reste tenue puis fond, le popup se fusionne, sans clignotement ni flash plein écran
- Sources couvertes : contact, projectiles, lasers Sniper / Noyau Oméga, zones Brouilleur, Tempête d'éclairs, frappes orbitales ; Dash et `F1` n'affichent aucun feedback
- SFX greybox synthétisés (Web Audio, sans fichiers) : hits, dash, level-up, coffre, événements, charge Sniper, Victoire / Game Over ; pas de sons de ramassage XP / Scraps / Nanoréparation ; voix limitées, cooldowns, mute `M`, volume persisté dans `singularity.settings`
- Version `0.0.33`

## PR #32 — Sauvegarde protégée

- Les saves écrites de la v0.0.1 à la v0.0.29 se chargent avec runs, kills, maîtrises, Overclock et paliers intacts
- Une save illisible reste en place : avertissement console, pas de remplacement par les valeurs par défaut
- Avant toute écriture qui change une save lisible, copie de l'ancienne chaîne dans `singularity.save.backup`
- Reset toujours en deux clics distincts après 600 ms
- Version `0.0.32`

## PR #31 — Événement dynamique : Anomalie gravitationnelle

- **Anomalie gravitationnelle** (`gravityShift`) : durée **18 s**, pool avec Tempête d'éclairs et Panne énergétique, pas de répétition immédiate
- **5 à 6 puits gravitationnels** : rayon d'attraction ~`420–480 px`, au moins 2 puits entre `300` et `550 px` de l'exo-squelette, spawn hors obstacles, `>= 220 px` de l'exo-squelette, espacés ; aucun dégât
- Falloff plat : ~`50 %` de la force dès le bord intérieur du rayon, `100 %` près du centre, pour ennemis, loot, projectiles et exo-squelette
- Attraction symétrique : exo-squelette, Chasseur / Tireur / Sniper / Brouilleur / Élites, gemmes d'XP, Scraps, projectiles en vol ; Relais, obstacles et coffres restent fixes ; Broyeur et Noyau Oméga très faiblement attirés
- Attraction joueur plafonnée à **70 %** de la vitesse de marche ; Dash toujours capable de sortir ; collision obstacles et bords d'arène conservés, garde distance nulle
- Cadence fixe **187 s** depuis **02:00** : six événements sur 20 min pour toute combinaison 22 s / 12 s / 18 s, aucun recouvrement de **10:00** ni **20:00** ; `F2` ne chaîne pas un événement naturel
- HUD : bannière **Anomalie gravitationnelle !** violette, barre de durée ; puits à noyau sombre plus large, anneau violet/magenta, swirl discret, flèches violettes hors champ, fondu d'apparition / disparition, sans flash ; bouton `F2` **Anomalie gravitationnelle**
- Version `0.0.31`

## PR #30 — Review et stabilisation

- Review du code jouable après Élites, Broyeur, Noyau Oméga, paliers, obstacles, Tempête d'éclairs et Panne énergétique
- Victoire du Noyau Oméga reportée en fin de tick : la défaite reste prioritaire si l'exo-squelette tombe à 0 PV sur le même tick ; plus de kills après la mort
- Dash : i-frames dès la frame d'appui, y compris contre les frappes orbitales
- Obstacles : lasers Sniper / Noyau Oméga, éclairs, frappes orbitales et ouverture de coffre bloqués sans ligne de vue ; Arc Tesla et Drones Orbitaux restent non bloqués
- Save : IDs connus seulement, XP de maîtrise plafonnée au palier courant, `highestUnlockedTier` borné, stats bornées à `MAX_SAFE_INTEGER`
- Titre : actions Jouer / Hangar / reset visibles sur petit écran ; double-clic ne confirme plus la remise à zéro
- Code mort retiré (exports d'événements, agrégat Élite, couleurs de barres boss inutilisées)
- Version `0.0.30`

## PR #29 — Événement dynamique : Panne énergétique

- **Panne énergétique** (`energyOutage`) : durée **12 s**, pool avec la Tempête d'éclairs, pas de répétition immédiate
- Coupe data-driven des armes non physiques : **Impulsion** et **Arc Tesla** s'arrêtent ; **Drones Orbitaux** et **Dash** restent actifs
- Ennemis : Tireur, Sniper (visée annulée), projectiles du Broyeur, croix laser et spirale du Noyau Oméga coupés ; Chasseur, charge du Broyeur, Relais, Brouilleur et frappes orbitales restent actifs ; projectiles déjà en vol continuent
- Cadence fixe **187 s** depuis **02:00** : six événements sur 20 min pour toute combinaison 22 s / 12 s, aucun recouvrement de **10:00** ni **20:00** ; `F2` ne chaîne pas un événement naturel
- HUD : bannière **Panne énergétique !** ambre, barre de durée ; ambiance d'arène ambre douce sans flash ; bouton `F2` **Panne énergétique**
- Version `0.0.29`

## PR #28 — Noyau Oméga même si le Broyeur est vivant

- Cause : le spawn unique du **Noyau Oméga** (timer **20:00**, skip F2 et bouton **Spawn Gros Boss**) était bloqué par `MAX_ENEMIES` (`220`). Avec le **Broyeur** encore vivant, l'arène saturée empêchait le Gros Boss d'apparaître
- Les spawns uniques Broyeur et Noyau Oméga ignorent le plafond global ; ils passent avant le directeur de spawn pour rester prioritaires
- Les deux boss peuvent coexister ; barres HUD et badges `BOOST RELAIS` restent indépendants ; la Victoire arrive toujours à la mort du Noyau Oméga même si le Broyeur vit encore
- Crash à l'apparition du Noyau Oméga : un popup de dégâts hors champ (souvent un éclair de Tempête) laissait un trou dans le pool de textes Pixi, puis `label.visible` plantait le rendu et ne laissait que la grille. Le pool ignore désormais les trous et alloue les labels de façon dense
- Un skip F2 peut déclencher la Tempête prévue dès **02:00** parce que le chrono saute le jalon ; l'événement ne bloque plus le spawn ni le rendu des boss
- Version `0.0.28`

## PR #27 — Événement dynamique : Tempête d'éclairs

- Socle data-driven des événements de run (`lightningStorm`, extensible) : premier déclenchement à **02:00**, puis **02:45** après la fin de l'événement (`03:07` entre deux départs), durée ~**22 s**, six tempêtes sur 20 min, un seul événement actif, planning déterministe via `state.rng` ; `F2` repousse toujours le prochain créneau pour éviter deux tempêtes dos à dos
- **Tempête d'éclairs** : impacts uniformes sur toute l'arène toutes les ~`130–190 ms`, plafond `28` impacts simultanés, rayon `60`, hors obstacles
- Télégraphe cyan-électrique ~`1100 ms` (remplissage progressif + anneau qui se resserre), puis éclair vertical court ~`220 ms` sans flash plein écran
- Dégâts : ennemis et Élites `20 %` des PV max, Broyeur et Noyau Oméga `5 %` des PV max, via `enemyDamageTaken` / `noteEnemyHit` puis `resolveDeadEnemies` ; joueur `18` scalés au palier via `incomingPlayerDamage` / `notePlayerHit` ; Dash et `F1` ignorent les dégâts
- HUD : bannière centrée **Tempête en cours !** sous le timer et les barres de boss, pulsation douce, barre de durée restante ; panneau dev `F2` : **Tempête d'éclairs**
- Version `0.0.27`

## PR #26 — Obstacles de map + anti-kite

- Obstacles post-apo data-driven : blocs, piliers et murets AABB, layout curé avec légère variation seedée, zone de départ `>= 260 px` dégagée, couloirs `>= 180 px`
- Collision cercle vs AABB : joueur (y compris Dash), ennemis, Élites, Broyeur et Noyau Oméga glissent sans pénétrer ; la charge du Broyeur s’arrête contre un obstacle
- Projectiles joueur, Tireur, Broyeur et Noyau Oméga détruits au contact d’un obstacle ; Drones Orbitaux et Arc Tesla non bloqués
- Spawns, coffres à Scraps et drops décalés jamais placés dans un obstacle
- Anti-kite : ~38 % des spawns de masse dans un cône devant la marche, vitesse temporelle `×1,0 → ×1,22` sur 20 min, variance Chasseur `±8 %`
- Greybox industriel lisible : corps gris-acier, cadre net, marquage ambre / cyan discret
- Playtest : Tireur à portée `+40 %` (`336` / `476`), projectiles jusqu’aux limites de map ou obstacles ; 26 obstacles plus massifs (murs, conteneurs, bunkers), couloirs `>= 160 px`, rendu plus affirmé
- Version `0.0.26`

## PR #25 — 2 paliers de difficulté + XP dégressive + scaling temporel

- 2 paliers data-driven : Palier 1 (`×1,0`) débloqué par défaut ; Palier 2 après la première victoire contre le **Noyau Oméga** en Palier 1 (PV `×2,1`, dégâts `×1,45`, XP de maîtrise `×1,75`, Scraps `×1,35`)
- XP de maîtrise persistante (armes, exo-squelette, Overclock) : `M(Δ) = 3 / (3 + 2 · Δ²)` avec `Δ = max(0, palier débloqué − palier joué)` (`Δ = 1` → `60 %`) ; l’XP de run n’est pas dégressive
- Scaling temporel `00:00 → 20:00` selon le temps de run uniquement : PV `×1 → ×4`, dégâts `×1 → ×1,6`, XP `×1 → ×1,8`, Scraps `×1 → ×1,5` (arrondi, min 1)
- Mini-boss **Broyeur** et Gros Boss **Noyau Oméga** : scaling de palier seulement, sans multiplicateur temporel
- Save : `highestUnlockedTier` et `selectedTier`, migration rétro-compatible ; sélecteur compact sur l’écran titre, Palier visible en HUD / pause / fin de run
- Écran Victoire : mention claire quand le Palier 2 vient d’être débloqué ; panneau dev `F2` : **Débloquer Palier 2**
- Version `0.0.25`

## PR #24 — Gros Boss à 20:00 (Noyau Oméga)

- Gros Boss de fin de run **Noyau Oméga** : noyau cyber blindé, rayon `56`, `4200` PV, jamais Élite, hors budget de spawn, immunisé au knockback
- Apparition unique à **20:00** ; la run ne se termine plus automatiquement : la **Victoire** arrive à la destruction du Noyau Oméga
- Si le **Broyeur** vit encore à 20:00, les deux boss restent sur la map et se combattent en même temps
- Cycle lisible : poursuite très lente, croix laser rotative de longueur fixe `520 px`, salve spirale dont les projectiles traversent l’arène, frappes orbitales télégraphiées et clampées ; Phase 2 sous `50 %` PV (teinte ambre/magenta, cadence `+25 %`, 4 zones au lieu de 3)
- Barres de vie empilées sous le timer, indicateur hors champ, loot généreux (XP de run, maîtrise, Scraps) et toast `Noyau Oméga détruit` ; tout loot de run reste acquis
- Panneau dev `F2` : **Spawn Gros Boss** (en plus de **Aller à 19:50**)
- Fenêtre de version `v0.0.24` en 2 onglets **Changelog** et **Roadmap**
- Boost Relais toujours actif sur le Broyeur et le Noyau Oméga : anneau et chevron dorés hors des anneaux du boss, badge HUD `BOOST RELAIS` sur la barre de vie dédiée

## PR #23 — Déploiement, version, loot sans perte, spécialistes sans plafond

- Déploiement auto vers `singularity.dokkcorp.ch` : workflow GitHub Actions sur `main` et `workflow_dispatch`, lint / typecheck / tests / build, puis `rsync` vers le VPS
- Version officielle `0.0.<n° de PR>` : `0.0.23` ; badge discret sur l’écran titre, fenêtre Changelog + Roadmap (bouton ou Échap)
- Gemmes d’XP et Scraps : plus de despawn, plus de plafond destructif ; fusion anti-lag au-delà de `300` gemmes / `200` paquets, valeur totale conservée
- Nanoréparation : durée de vie **20 s** inchangée
- Spécialistes Sniper, Relais et Brouilleur sans plafond `maxAlive` ; rythme uniquement par le budget spécialistes et `MAX_ENEMIES`

## PR #22 — Mini-boss à 10:00

- Mini-boss de palier 1 **Broyeur** : gros châssis lourd, rayon `40`, `1680` PV, jamais Élite, hors budget de spawn
- Apparition unique à **10:00** ; s’il n’est pas tué, il reste jusqu’à **20:00**
- Cycle lisible : poursuite lente, charge en couloir fixe `420 px` (visée puis verrouillage `600 ms`), puis salve en étoile de `9` projectiles en 2 vagues décalées, qui traversent l’arène jusqu’à l’impact ou la sortie de map
- Barre de vie dédiée sous le timer, indicateur hors champ, loot généreux (XP de run, maîtrise, Scraps) et toast `Broyeur vaincu`
- Panneau dev `F2` : **Spawn Mini-boss** et **Aller à 09:50**

## PR #21 — Élites périodiques

- Élite = version plus grosse et plus forte d’un mob de **Masse** uniquement : Chasseur ou Tireur ; Sniper, Relais et Brouilleur jamais en Élite
- Multiplicateurs : rayon `×1,45`, PV `×4`, dégâts contact et projectile Tireur `×1,5`, vitesse `×1,1`
- Première Élite à **1:30**, puis toutes les `90 s` avant **10:00**, `75 s` de **10:00** à **15:00**, `60 s` ensuite ; timer gelé en pause, level-up, Game Over et Victoire
- Spawn sûr selon le rayon Élite ; report si aucune position sûre, jamais collée sur l’exo-squelette
- Kill : gemme d’XP `×5`, XP de maîtrise armes / exo `×4`, **16 Scraps** garantis décalés de la gemme
- Greybox : anneau or / magenta, contour net, barre de PV compacte au-dessus de l’Élite
- Panneau dev `F2` : **Élite Chasseur** et **Élite Tireur**
- Correctifs lisibilité : polygones Scraps / Relais / Brouilleur indépendants au rendu ; télégraphe Sniper calé sur `beamLength`

## PR #20 — Review et stabilisation

- Review du code jouable après timer 20 min, formations, Scraps, coffres et Condensateur
- Bonus de maîtrise figés au début de run : une arme équipée plus tard, la régénération et la Nanoréparation n’héritent plus des niveaux gagnés pendant la run
- Pause `Tab` : overlay reconstruit à l’ouverture seulement, bouton **Reprendre** stable ; bonus affichés = bonus réellement appliqués
- Collisions contact / projectiles / Drones Orbitaux : rayon de requête calé sur le plus grand ennemi vivant, prêt pour les Élites
- Formations : plus de spawn avant le déblocage ; spawn de fond annulé si aucune position sûre
- Plafonds loot / zones Brouilleur, grille d’arène statique, pause / coffres / Game Over toujours lançables en 1 clic
- Dash : i-frames sur toute la durée, dernière frame comprise ; contact pendant le dash pose le cooldown sans dégâts
- Victoire à 20:00 dès 72 000 ticks ; Game Over gèle les FX ; ennemis empilés se séparent ; `schemaVersion: "1"` conservé

## PR #19 — Coffres à Scraps

- 3 coffres à Scraps simultanés, replacement sûr dans l’arène après ouverture
- Ouverture volontaire à **E** (QWERTY / AZERTY), jamais au simple contact ; coût `roundTo5(25 * 1.45^n)`
- Premier objet data-driven : **Condensateur**, `+2` dégâts bruts sur les armes équipées et celles prises plus tard dans la run, cumulable
- Prompt `[E]` / coût, toast `Condensateur (+2 dégâts)`, objets visibles en pause `Tab`
- Panneau dev `F2` : `+200 Scraps` ; `E` ignoré hors run active, `pendingInteract` reset au blur / pause / level-up / fin de run

## PR #18 — Scraps au sol

- Drop de **Scraps** à la mort des ennemis : Chasseur `35 %` → `2`, Tireur `50 %` → `4`, Sniper / Relais / Brouilleur `75 %` → `8`
- Durée de vie au sol **20 s**, aimant selon le rayon de ramassage effectif (bonus Drones Orbitaux inclus), ramassage au chevauchement des corps
- Compteur de Scraps en HUD, pause `Tab`, Game Over et Victoire ; reset à `0` en début de run, jamais persisté
- Rendu hexagonal cuivre / ambre, distinct des gemmes d’XP et de la Nanoréparation, absorption discrète sans flash

## PR #17 — Enrichissement des formations (20 min)

- Flux de fond : budgets de **masse** et de **spécialistes** séparés, montée continue de `0:00` à `20:00`
- Arrivées inchangées : Tireur ~`35 s`, Sniper ~`58 s`, Relais ~`75 s`, Brouilleur ~`90 s`
- Plafonds : Sniper `maxAlive: 2`, Brouilleur `maxAlive: 15`, Relais sans plafond
- Formations ponctuelles **Essaim**, **Encerclement** et **Escouade**, taille croissante, spécialiste d’Escouade après `2–3 min`
- Encerclement : anneau à distance sûre ; un slot hors arène ou trop proche est retiré ou replacé, jamais collé sur l’exo-squelette
- Timer de formation gelé en pause `Tab`, level-up, Game Over et Victoire
- Panneau dev `F2` : section **Formations** (`Essaim`, `Encerclement`, `Escouade`)

## PR #16 — Timer de run 20 min

- Chrono de run jusqu’à **20:00**, constantes `RUN_DURATION_MS` et `MINI_BOSS_TIME_MS` dans `src/data/`
- HUD `MM:SS / 20:00` centré en haut, police large tabulaire, barre de progression et marqueur à **10:00**
- Fin de run à 20:00 si l’exo-squelette est encore en vie : statut **victory**, temps plafonné, simulation / FX / timers gelés
- Défaite prioritaire si les PV tombent à 0 sur le même tick que 20:00
- Overlay **Victoire · Run terminée (20:00)** : même recap de maîtrise que le Game Over, accent distinct, **Rejouer** et **Menu titre**
- Save : runs, kills, meilleur temps, XP de maîtrise d’armes / Overclock et XP d’exo-squelette
- Pause `Tab` inactive en victoire ; panneau dev `F2` masqué au Game Over et à la Victoire
- `F2` : section **Temps** avec `+2 min` et `Aller à 19:50`

## PR #15 — Lisibilité combat + premier polish HUD & overlays

- Hits ennemis : teinte douce ~80 ms, sans strobe blanc, plus nombres de dégâts flottants (~450 ms, dérive légère, plafond 48)
- Morts : 3–5 éclats géométriques dans la couleur de l’ennemi (~180 ms, plafond 120)
- Gemmes d’XP : absorption discrète, sans flash ; Nanoréparation : anneau vert doux autour de l’exo-squelette et `+XX PV`
- Dash : ripple directionnel au départ ; level-up : anneau néon autour de l’exo-squelette, sans flash d’écran
- Dégâts reçus : teinte rouge douce sur l’exo-squelette et micro-shake caméra ≤ 3,5 px, ~120 ms, borné
- FX, nombres, éclats et shake gelés en pause `Tab` et level-up ; shake remis à zéro au Game Over et en nouvelle run
- HUD plus compact : PV, Dash, XP, kills, timer, indication `Tab · Pause`, lueur lente sous 25 % PV ; armes visibles en pause `Tab`
- Montée de niveau persistant de l’exo-squelette en run : anneau ambre doux et toast `LVL UP`, sans pause ni flash ; aucun cue pour la maîtrise d’arme ni les cheats `F2`
- Overlays Level-up, Pause, Hangar et Game Over alignés, sans clip en 1280×800

## PR #14 — 3ᵉ exo-squelette (`Bastion`) + bonus partagés + Hangar

- Bastion : 135 PV, vitesse 190, dash 3,4 s, Drones Orbitaux ; silhouette octogonale ambre / violet
- XP persistante identique aux autres exo-squelettes, cap **100**, sans Overclock ni niveau en run
- Bonus partagés tous les 10 niveaux : paliers impairs `+0,2` PV/s de régénération ; paliers pairs `+3` PV de Nanoréparation
- Régénération uniquement en run active, jamais au-delà de `maxHp`, jamais sur un exo-squelette à 0 PV
- Titre allégé : 3 cartes d'exo-squelette, **Jouer**, **Hangar**, stats compactes
- Hangar : onglets Armes, Exo-squelettes et Bonus partagés, paliers 10→100, **Retour** et Échap
- Pause `Tab` : régénération et soin effectif de Nanoréparation
- Save : `chassis.bastion` initialisé si une ancienne sauvegarde ne le contient pas
- Plafond de slots armes / modules lié au niveau persistant de l'exo-squelette : `2 + floor(niveau / 25)` (2 → 6), affiché `Slots X`
- Plus d'i-frames globales au hit : chaque ennemi a un cooldown de contact `650 ms` ; projectiles, lasers et zones restent indépendants
- Game Over : recap compact des paliers, layout sans clip, cheats `F2` recalent la baseline de début de run

## PR #13 — 2ᵉ exo-squelette (`Volt`) + XP persistante d'exo-squelette (cap 100)

- Renommage joueur : Châssis devient **Exo-squelette** ; la save garde la clé `chassis`
- Prototype : 100 PV, vitesse 210, dash 3 s, Impulsion ; Volt : 85 PV, vitesse 235, dash 2,5 s, Arc Tesla
- XP persistante d'exo-squelette, même courbe que les armes, cap **100**, sans Overclock ni niveau en run
- Bonus propre : `+0,5 %` PV max par niveau de 2 à 99, puis `+1 %` au niveau 100 (`+50 %` pile)
- Bonus partagés tous les 10 niveaux : Prototype PV / dash, Volt réduction de dégâts / vitesse
- Titre : sélecteur d'exo-squelette ; pause, Game Over et cheat dev `F2` `Exo → Nv 100`

## PR #12 — Overclock infini

- Overclock infini après le cap 100 : `floor(1000 * 1.15^k)`, `+1 %` dégâts par niveau
- Surplus d’XP de maîtrise au niveau 100 versé dans l’Overclock, XP cumulative en save
- Paliers visuels néon aux caps OC 10 / 25 / 50 pour Impulsion, Arc Tesla et Drones Orbitaux
- Titre, pause `Tab` et Game Over : niveau OC, barre, bonus et paliers débloqués
- `OC X` affiché à côté du nom d’arme dès que l’Overclock est actif
- Panneau dev `F2` : `Armes → Nv 100`, `+1 Overclock`, `+10 Overclock`
- Drones Orbitaux : paliers impairs `+2 %` vitesse de déplacement, paliers pairs `+4 px` de ramassage
- Maîtrise d’arme : `+50 %` dégâts pile au niveau 100

## PR #11 — XP persistante d’armes (cap 100)

- XP de maîtrise par arme, formule `floor(80 * L^1.5)`, cap **100**
- Kill : Chasseur `8`, Tireur `15`, Sniper / Relais / Brouilleur `30`, toutes les armes équipées
- Chaque arme : `+0,5 %` dégâts par niveau de maîtrise de 2 à 99, puis `+1 %` au niveau 100 (`+50 %` pile), en plus des bonus partagés
- 1 stat permanente tous les 10 niveaux, bonus partagés recalculés depuis les niveaux
- Pause `Tab` : stats live de l'exo-squelette et des armes ; reset de sauvegarde sur le titre
- Plus de niveau d’arme en run : uniquement la maîtrise persistante ; les upgrades de level-up boostent les stats directement

## PR #10 — Review et stabilisation Slice 0

- Review du code jouable après le roster de 5 archétypes
- Correctifs : pénétration d’Impulsion, spawn mural, portée d’Impulsion, ciblage Relais, zones Brouilleur, flux de masse, pause, loot, perf
- Review / stabilisation toutes les 10 PR ; `AGENTS.md` reste court

## PR #9 — 3ᵉ spécialiste rare Brouilleur / Zone

- Brouilleur : octogone vert lime, mi-distance, zones d'énergie temporaires au sol
- Dégâts périodiques `8` PV / `500 ms` et ralentissement `-25 %` non cumulable
- Budget lourd `8`, plafond `maxAlive: 15`, jamais en Élite, entrée vers `90 s`

## PR #8 — 2ᵉ spécialiste rare Relais / Support

- Relais : pylône hexagonal doré fixe, aura `170 px` non cumulable
- Alliés dans l'aura : `-25 %` dégâts subis, `+15 %` vitesse ; le Relais ne se buffe pas
- Budget lourd `8`, sans plafond `maxAlive`, jamais en Élite, entrée vers `75 s`
- Outils dev `F1` invincible et `F2` spawn manuel depuis `ENEMIES`

## PR #7 — 1er spécialiste rare Laser / Sniper

- Sniper : chevron cyan, longue distance, trait de visée puis tir laser en ligne
- Budget lourd `8`, plafond `maxAlive: 2`, jamais en Élite, entrée vers `58 s`
- Budget spécialistes séparé du flux de masse Chasseur / Tireur
- Level-up : au moins 1 nouvelle arme, 2ᵉ arme possible, ordre mélangé

## PR #6 — Tireur et directeur de spawn hybride

- Tireur : losange orange, mi-distance, télégraphe court puis projectile lent
- Directeur de spawn hybride : budget par seconde, coût Chasseur `1` / Tireur `3`, plafond `maxAlive`
- Arrivée du Tireur vers `35 s` ; 1ʳᵉ formation ponctuelle (essaim / escouade) vers `65 s`
- Projectiles ennemis en losange magenta, sans halo

## PR #5 — 3ᵉ arme Drones Orbitaux

- Drones Orbitaux : 2 drones violets en orbite, dégâts au contact, cooldown court, léger recul radial
- 1 exo-squelette = 1 arme de départ (Impulsion) ; plafond de **2 armes** en run
- Level-up : au plus 2 cartes identiques dans un tirage de 3
- Table d'upgrades des Drones Orbitaux par rareté
- `JOURNAL.md` créé ; `ROADMAP.md` recentrée sur les jalons

## PR #4 — 2ᵉ arme en run (plafond 2) + recalibrage d'Impulsion

- Impulsion : cadence `1.3`, dégâts `16`, rafale ~60 ms, pénétration des projectiles
- Arc Tesla : éclair instantané à rebonds, rendu cyan / blanc
- Plafond de **2 armes** ; le level-up propose une nouvelle arme si un slot est libre, sinon un upgrade spécifique
- Raretés Ordinaire / Commun / Rare / Épique / Légendaire, avec 1 / 1 / 2 / 2 / 3 stats distinctes
- Overlay de level-up : pastilles `1` / `2` / `3` centrées, rareté lisible par la bordure
- Aimant à XP réduit ; Nanoréparation à `0,7 %`, cooldown `12 s`, soin `15 PV`

## PR #3 — Dash Shift-gauche, cooldown, i-frames et feedback greybox

- Shift-gauche : dash dans la direction du mouvement
- Cooldown `3 s`, i-frames pendant le dash, respect des bornes d'arène
- Afterimages néon et barre de dash sous les PV

## PR #2 — GDD / ROADMAP, oxlint, courbe d'XP, Nanoréparation

- Design validé documenté ; jalons futurs découpés
- `oxlint` + `@cloudflare/oxlint-config`
- Courbe d'XP de run : `floor(10 + 8*(L-1) + 1.8*(L-1)^2)`
- Nanoréparation en loot aléatoire au sol

## PR #1 — Fondation Slice 0 + docs

- `GDD.md`, `AGENTS.md`, `ROADMAP.md`
- Stack TypeScript strict, Vite, PixiJS, Vitest
- Greybox jouable : 1 exo-squelette, 1 arme auto-fire, 1 ennemi, vagues, gemmes d'XP, level-up, HUD, titre, Game Over
- Save JSON `schemaVersion: 1`
