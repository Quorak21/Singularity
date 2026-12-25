/** Nombre de coffres à Scraps actifs en même temps sur la map. */
export const SCRAP_CHEST_COUNT = 3;

export const SCRAP_CHEST_RADIUS = 18;

/** Rayon d'interaction volontaire, hors rayon du corps de l'exo-squelette. */
export const SCRAP_CHEST_INTERACT_RADIUS = 72;

/** Marge entre le bord du coffre et le mur de l'arène. */
export const SCRAP_CHEST_WALL_MARGIN = 88;

/** Distance minimale entre le centre d'un coffre et le spawn / l'exo-squelette. */
export const SCRAP_CHEST_PLAYER_CLEARANCE = 280;

/** Distance minimale entre deux coffres. */
export const SCRAP_CHEST_MIN_SEPARATION = 340;

export const SCRAP_CHEST_PLACE_ATTEMPTS = 48;

export const SCRAP_CHEST_FRAME_COLOR = 0xe0_a0_3a;
export const SCRAP_CHEST_BODY_COLOR = 0x3a_2a_14;
export const SCRAP_CHEST_CORE_COLOR = 0x3e_e0_ff;
export const SCRAP_CHEST_CORE_READY_COLOR = 0xff_c1_4a;
export const SCRAP_CHEST_RING_LIFE_MS = 320;
export const SCRAP_CHEST_TOAST_LIFE_MS = 1100;
export const MAX_RUN_TOASTS = 8;
export const DEV_SCRAP_CHEAT_AMOUNT = 200;

/**
 * Coût d'ouverture du n-ième coffre : `roundTo5(25 * 1.45^n)`.
 * `n` = nombre de coffres déjà ouverts dans la run.
 */
export function getScrapChestCost(openedCount: number): number {
  const n = Math.max(0, Math.floor(openedCount));
  return Math.round((25 * 1.45 ** n) / 5) * 5;
}

export function formatScrapChestPrompt(cost: number, ready: boolean): string {
  const amount = Math.max(0, Math.floor(cost));
  return ready ? `[E] ${amount}` : `${amount} Scraps`;
}
