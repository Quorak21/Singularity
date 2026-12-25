/** XP de run nécessaire pour passer du niveau `level` au suivant. */
export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  const delta = safeLevel - 1;
  return Math.floor(10 + 8 * delta + 1.8 * delta * delta);
}

export const GEM_RADIUS = 6;
export const GEM_MAGNET_FACTOR = 1.4;
export const GEM_MAGNET_SPEED = 340;
export const MAX_GEMS = 300;
export const GEM_PILE_RADIUS_MAX = 11;
