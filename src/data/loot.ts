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
