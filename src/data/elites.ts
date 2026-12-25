import { MINI_BOSS_TIME_MS, RUN_DURATION_MS } from "./run";

export const ELITE_RADIUS_MULTIPLIER = 1.45;
export const ELITE_HP_MULTIPLIER = 4;
export const ELITE_DAMAGE_MULTIPLIER = 1.5;
export const ELITE_SPEED_MULTIPLIER = 1.1;
export const ELITE_XP_MULTIPLIER = 5;
export const ELITE_MASTERY_XP_MULTIPLIER = 4;
export const ELITE_GUARANTEED_SCRAPS = 16;

export const ELITE_FIRST_SPAWN_MS = 90_000;
export const ELITE_INTERVAL_EARLY_MS = 90_000;
export const ELITE_INTERVAL_MID_MS = 75_000;
export const ELITE_INTERVAL_LATE_MS = 60_000;
export const ELITE_MID_TIME_MS = MINI_BOSS_TIME_MS;
export const ELITE_LATE_TIME_MS = 15 * 60 * 1000;

export const ELITE_RING_GOLD = 0xff_d2_4a;
export const ELITE_RING_MAGENTA = 0xff_4a_d2;
export const ELITE_RING_HIGHLIGHT = 0xff_f4_d2;
export const ELITE_HP_BAR_FILL = 0xff_d2_4a;
export const ELITE_HP_BAR_BACK = 0x1a_10_14;
export const ELITE_HP_BAR_WIDTH = 28;
export const ELITE_HP_BAR_HEIGHT = 3.4;

export const ELITE_CONFIG = {
  radiusMultiplier: ELITE_RADIUS_MULTIPLIER,
  hpMultiplier: ELITE_HP_MULTIPLIER,
  damageMultiplier: ELITE_DAMAGE_MULTIPLIER,
  speedMultiplier: ELITE_SPEED_MULTIPLIER,
  xpMultiplier: ELITE_XP_MULTIPLIER,
  masteryXpMultiplier: ELITE_MASTERY_XP_MULTIPLIER,
  guaranteedScraps: ELITE_GUARANTEED_SCRAPS,
  firstSpawnMs: ELITE_FIRST_SPAWN_MS,
  intervalEarlyMs: ELITE_INTERVAL_EARLY_MS,
  intervalMidMs: ELITE_INTERVAL_MID_MS,
  intervalLateMs: ELITE_INTERVAL_LATE_MS,
  midTimeMs: ELITE_MID_TIME_MS,
  lateTimeMs: ELITE_LATE_TIME_MS,
  runDurationMs: RUN_DURATION_MS,
} as const;

export function eliteIntervalMs(timeMs: number): number {
  if (timeMs >= ELITE_LATE_TIME_MS) {
    return ELITE_INTERVAL_LATE_MS;
  }
  if (timeMs >= ELITE_MID_TIME_MS) {
    return ELITE_INTERVAL_MID_MS;
  }
  return ELITE_INTERVAL_EARLY_MS;
}

export function eliteScaled(base: number, multiplier: number): number {
  return base * multiplier;
}
