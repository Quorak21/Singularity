/** `prod.slice.iteration` — prod `0` avant la v1 ; l'itération repart à `01` à chaque slice. */
export const GAME_VERSION_PROD = 0;
export const GAME_VERSION_SLICE = 2;
export const GAME_VERSION_ITERATION = 1;
export const GAME_VERSION = `${GAME_VERSION_PROD}.${GAME_VERSION_SLICE}.${String(GAME_VERSION_ITERATION).padStart(2, "0")}`;

export interface ReleaseNoteEntry {
  title: string;
  detail: string;
}

/** Changelog rapide des évolutions jouables récentes. */
export const CHANGELOG: ReadonlyArray<ReleaseNoteEntry> = [
  {
    title: "Crédits persistants",
    detail: "Les Élites lâchent parfois 1 Crédit. Mini-boss et Gros Boss en donnent 1 au premier kill d'un palier, puis au taux standard. Les Crédits restent au sol, se ramassent comme le loot, et s'ajoutent au solde même en cas de mort.",
  },
  {
    title: "Review et stabilisation",
    detail: "Le Démon apparaît à distance même près du bord, varie son point d'apparition et n'attire plus les tirs. Survivre à sa chasse est récompensé. Jackpot et Scraps au sol sont crédités en fin de run. Zéro dégât échoue dès qu'un hit arrive après activation. La Tour radio se charge seulement en ligne de vue. Le Tireur est plafonné à 22 simultanés. Le Bouclier affiche le feedback de hit même si les PV ne bougent pas.",
  },
  {
    title: "Retrait barre doublon",
    detail: "La Tour radio n'affiche plus la barre de charge sous le sprite. L'anneau de charge reste l'indicateur dans le monde ; la barre HUD Tour radio est inchangée.",
  },
  {
    title: "Joker",
    detail: "Le Joker rejoint les perks au sol, très rare, non aspiré par l'aimant. Au ramassage : Surpuissance, Apocalypse, Le Démon (45 s) ou Médoc mystère. Un second Joker ajoute une issue encore inactive ; les effets s'empilent. La bannière d'issue reste ~5 s, puis disparaît en fondu.",
  },
  {
    title: "Perk Scraps jackpot",
    detail: "Le Jackpot rejoint les perks au sol, plus rare. Au ramassage, 3 rouleaux tournent 1,5 s sans pause, puis une gerbe de Scraps tombe au sol. Le résultat reste 3 s, puis disparaît en fondu. Petit gain, Gros gain ou JACKPOT, montants liés au prix du coffre et au temps de run.",
  },
  {
    title: "Perks au sol",
    detail: "Les ennemis lâchent rarement Surcharge moteur, Cadence max ou Bouclier. Cadeaux lisibles au sol, ramassage au contact, 30 s max. Un même perk rafraîchit la durée. HUD avec le temps restant. Gemmes et Scraps restent au sol.",
  },
  {
    title: "Terminaux de défi",
    detail: "Jusqu'à 3 terminaux restent sur la map, décalés des Tours radio. E lance un défi : Horde marquée, Zéro dégât, Pas de dash, Coffre éphémère ou Mob doré. Le terminal disparaît après activation. Réussite : Scraps et un objet. Échec : aucune pénalité.",
  },
  {
    title: "Tour radio",
    detail: "Jusqu'à 3 tours radio restent sur la map. Rester 7 s dans le rayon charge la tour et donne un objet de sa pool. Sortir remet la charge à 0. Une tour terminée disparaît en fondu et libère une place. Aucun ennemi n'apparaît dans la zone de la tour.",
  },
  {
    title: "Feedback de hit joueur",
    detail: "Chaque dégât teinte l'exo en rouge, le recule, affiche le montant, pulse la barre de PV et fait trembler tout l'écran, HUD compris. SFX greybox synthétisés, volume et mute (M) hors sauvegarde. Dash et F1 restent silencieux.",
  },
  {
    title: "Sauvegarde protégée",
    detail: "Les saves v0.0.1 à v0.0.29 se chargent avec la progression intacte. Une save illisible n'est plus écrasée, et une copie singularity.save.backup est écrite avant toute migration.",
  },
  {
    title: "Anomalie gravitationnelle",
    detail: "Événement de 18 s : 5 à 6 puits, dont 2 proches, attirent dès le bord du rayon l'exo-squelette, les ennemis, le loot et les projectiles, sans dégâts. Relais, obstacles et coffres restent fixes. L'attraction du joueur est plafonnée pour toujours pouvoir s'éloigner.",
  },
  {
    title: "Review et stabilisation",
    detail: "Victoire du Noyau Oméga, i-frames de dash sur les frappes orbitales, obstacles qui bloquent lasers / éclairs / coffres, sauvegarde durcie, titre mobile lisible.",
  },
  {
    title: "Panne énergétique",
    detail: "Événement de 12 s : Impulsion, Arc Tesla, tirs et lasers ennemis s'arrêtent. Drones Orbitaux, Dash, contacts et charges restent actifs.",
  },
  {
    title: "Noyau Oméga même avec le Broyeur vivant",
    detail: "Le Gros Boss apparaît à 20:00 et via F2 même si le Broyeur est encore sur la map, y compris quand l'arène est saturée. Les deux barres de vie restent visibles. Un popup hors champ ne fige plus le rendu. La victoire arrive à la destruction du Noyau Oméga.",
  },
  {
    title: "Tempête d'éclairs",
    detail: "Événement dynamique périodique : impacts télégraphiés sur toute l'arène, 20 % des PV max aux unités et Élites, 5 % aux boss, dégâts aussi au joueur. Dash et invincibilité protègent.",
  },
  {
    title: "Obstacles de map et anti-kite",
    detail: "Murs, conteneurs et bunkers structurent l’arène. Les projectiles s’arrêtent au contact. Le Tireur tire plus loin, une partie des spawns arrive devant la marche, et la vitesse des ennemis monte doucement jusqu’à 20:00.",
  },
  {
    title: "2 paliers, XP dégressive et scaling temporel",
    detail: "Palier 2 après le Noyau Oméga en Palier 1. Farmer un palier trop bas réduit l’XP de maîtrise (60 % à 1 palier d’écart). PV, dégâts, XP et Scraps montent de 00:00 à 20:00.",
  },
  {
    title: "Gros Boss Noyau Oméga à 20:00",
    detail: "Apparition unique en fin de run. S’il reste le Broyeur, les deux boss se battent ensemble. La victoire arrive à la destruction du Noyau Oméga.",
  },
  {
    title: "Mini-boss Broyeur à 10:00",
    detail: "Apparition unique à mi-run. S’il n’est pas détruit, il reste jusqu’à 20:00.",
  },
  {
    title: "Élites périodiques",
    detail: "Chasseurs et Tireurs plus gros et plus forts, avec un loot renforcé.",
  },
  {
    title: "Scraps et coffres au sol",
    detail: "Les Scraps ouvrent des coffres à l’appui de E et donnent des objets de run.",
  },
  {
    title: "3 exo-squelettes, maîtrise et Overclock",
    detail: "Prototype, Volt et Bastion, avec Hangar, paliers et Overclock infini des armes.",
  },
  {
    title: "XP et Scraps sans despawn",
    detail: "Gemmes et Scraps restent au sol. Au-delà du seuil anti-lag, les tas fusionnent sans perte.",
  },
  {
    title: "Spécialistes sans plafond individuel",
    detail: "Sniper, Relais et Brouilleur s’empilent s’ils ne sont pas détruits, dans la limite du budget et du plafond global d’ennemis.",
  },
];

/** Roadmap grossière pour les testeurs. */
export const ROADMAP_MILESTONES: ReadonlyArray<ReleaseNoteEntry> = [
  {
    title: "Méta, Ateliers et Crédits",
    detail: "Crédits persistants, raretés, modules, Tâches, ateliers et casier.",
  },
  {
    title: "Skills actifs et objets Uniques",
    detail: "Skills 1 / 2 / 3, signature d’exo-squelette, Uniques et Compagnon.",
  },
  {
    title: "Packaging desktop",
    detail: "Shell Electron ou Tauri, save JSON inchangée, prête pour Steam Cloud.",
  },
];
