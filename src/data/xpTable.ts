/** XP de run nécessaire pour passer du niveau `level` au suivant. */
export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 8 + (safeLevel - 1) * 5;
}

export const GEM_RADIUS = 6;
export const GEM_MAGNET_FACTOR = 2.35;
export const GEM_MAGNET_SPEED = 340;
