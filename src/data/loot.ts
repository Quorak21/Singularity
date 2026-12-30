/** Probabilité qu'un ennemi tué droppe une Nanoréparation. */
export const NANOREPAIR_DROP_CHANCE = 0.007;

/** Délai minimum entre deux drops de Nanoréparation. */
export const NANOREPAIR_DROP_COOLDOWN_MS = 12_000;

export const NANOREPAIR_HEAL = 15;

/** Soin effectif d'une Nanoréparation : base + bonus partagé de Bastion. */
export function nanorepairHealAmount(sharedBonus = 0): number {
  return NANOREPAIR_HEAL + Math.max(0, sharedBonus);
}
export const NANOREPAIR_RADIUS = 8;
export const NANOREPAIR_LIFE_MS = 20_000;
export const NANOREPAIR_COLOR = 0x39_ff_14;
export const NANOREPAIR_CORE_COLOR = 0xd8_ff_d0;

/** Écart radial des drops secondaires par rapport à la gemme d'XP. */
export const LOOT_SPREAD_MIN_PX = 14;
export const LOOT_SPREAD_MAX_PX = 18;
export const LOOT_SPREAD_PX = 16;
export const SCRAP_DROP_ANGLE = 0;
export const NANOREPAIR_DROP_ANGLE = Math.PI;

export interface ScrapDropDef {
  chance: number;
  amount: number;
}

/** Drops de Scraps par archétype d'ennemi. */
export const SCRAP_DROPS: Record<string, ScrapDropDef> = {
  scrapDrone: { chance: 0.35, amount: 2 },
  shooter: { chance: 0.5, amount: 4 },
  sniper: { chance: 0.75, amount: 8 },
  relay: { chance: 0.75, amount: 8 },
  jammer: { chance: 0.75, amount: 8 },
  goldenMob: { chance: 1, amount: 10 },
};

export const SCRAP_RADIUS = 7;
export const MAX_SCRAP_DROPS = 200;
export const SCRAP_PILE_RADIUS_MAX = 12;
export const MAX_NANOREPAIR_DROPS = 24;
export const SCRAP_COLOR = 0xc4_78_32;
export const SCRAP_CORE_COLOR = 0xf0_c1_4a;
export const SCRAP_HOLE_COLOR = 0x3a_22_0c;

export function scrapDropForEnemy(enemyId: string): ScrapDropDef | undefined {
  return SCRAP_DROPS[enemyId];
}
