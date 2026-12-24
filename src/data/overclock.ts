import { WEAPON_MASTERY_MAX_LEVEL } from "./mastery";
import type { WeaponMasteryProgress } from "./mastery";

export const WEAPON_OVERCLOCK_DAMAGE_PER_LEVEL = 0.01;
export const OVERCLOCK_XP_BASE = 1000;
export const OVERCLOCK_XP_GROWTH = 1.15;

export const OVERCLOCK_NEON_TIER_1_LEVEL = 10;
export const OVERCLOCK_NEON_TIER_2_LEVEL = 25;
export const OVERCLOCK_NEON_TIER_3_LEVEL = 50;

export type OverclockVisualTier = 0 | 1 | 2 | 3;

export interface OverclockProgress {
  overclockLevel: number;
  currentLevelXp: number;
  nextLevelXp: number;
}

export interface OverclockNeonStyle {
  tier: OverclockVisualTier;
  ringPad: number;
  ringWidth: number;
  ringAlpha: number;
  coreScale: number;
  coreAlpha: number;
  pulse: boolean;
  chromatic: boolean;
}

const OVERCLOCK_DERIVE_GUARD = 100_000;

/** XP d'Overclock pour passer du niveau `k` au suivant. `k >= 0`, sans plafond. */
export function overclockXpRequiredForLevel(overclockLevel: number): number {
  const k = Math.max(0, Math.floor(overclockLevel));
  return Math.floor(OVERCLOCK_XP_BASE * OVERCLOCK_XP_GROWTH ** k);
}

/** Dérive le niveau d'Overclock et la progression depuis l'XP cumulative. */
export function deriveOverclockProgress(overclockXp: number): OverclockProgress {
  let remaining = Math.max(0, Math.floor(overclockXp));
  let overclockLevel = 0;
  let nextLevelXp = overclockXpRequiredForLevel(overclockLevel);

  for (let step = 0; step < OVERCLOCK_DERIVE_GUARD; step += 1) {
    if (!Number.isFinite(nextLevelXp) || nextLevelXp <= 0 || remaining < nextLevelXp) {
      break;
    }
    remaining -= nextLevelXp;
    overclockLevel += 1;
    nextLevelXp = overclockXpRequiredForLevel(overclockLevel);
  }

  return {
    overclockLevel,
    currentLevelXp: remaining,
    nextLevelXp: Number.isFinite(nextLevelXp) && nextLevelXp > 0 ? nextLevelXp : remaining,
  };
}

export function weaponOverclockLevel(progress: WeaponMasteryProgress): number {
  if (progress.level < WEAPON_MASTERY_MAX_LEVEL) {
    return 0;
  }
  return deriveOverclockProgress(progress.overclockXp).overclockLevel;
}

/** Bonus de dégâts propre à l'arme : +1 % par niveau d'Overclock. */
export function weaponOverclockDamageBonus(overclockLevel: number): number {
  return WEAPON_OVERCLOCK_DAMAGE_PER_LEVEL * Math.max(0, Math.floor(overclockLevel));
}

export function overclockVisualTier(overclockLevel: number): OverclockVisualTier {
  const level = Math.max(0, Math.floor(overclockLevel));
  if (level >= OVERCLOCK_NEON_TIER_3_LEVEL) {
    return 3;
  }
  if (level >= OVERCLOCK_NEON_TIER_2_LEVEL) {
    return 2;
  }
  if (level >= OVERCLOCK_NEON_TIER_1_LEVEL) {
    return 1;
  }
  return 0;
}

export function overclockNeonLabel(tier: OverclockVisualTier): string | null {
  if (tier === 1) {
    return "Néon I";
  }
  if (tier === 2) {
    return "Néon II";
  }
  if (tier === 3) {
    return "Néon III";
  }
  return null;
}

export function overclockNeonStyle(tier: OverclockVisualTier): OverclockNeonStyle {
  if (tier === 1) {
    return {
      tier,
      ringPad: 2.4,
      ringWidth: 1.35,
      ringAlpha: 0.88,
      coreScale: 0.42,
      coreAlpha: 0.95,
      pulse: false,
      chromatic: false,
    };
  }
  if (tier === 2) {
    return {
      tier,
      ringPad: 3.1,
      ringWidth: 1.7,
      ringAlpha: 0.94,
      coreScale: 0.5,
      coreAlpha: 1,
      pulse: true,
      chromatic: false,
    };
  }
  if (tier === 3) {
    return {
      tier,
      ringPad: 3.8,
      ringWidth: 2.05,
      ringAlpha: 1,
      coreScale: 0.56,
      coreAlpha: 1,
      pulse: true,
      chromatic: true,
    };
  }
  return {
    tier: 0,
    ringPad: 0,
    ringWidth: 0,
    ringAlpha: 0,
    coreScale: 0,
    coreAlpha: 0,
    pulse: false,
    chromatic: false,
  };
}

export function overclockNeonAccent(weaponId: string, fallback: number): number {
  if (weaponId === "pulse") {
    return 0xff_e0_8a;
  }
  if (weaponId === "teslaArc") {
    return 0xb8_fb_ff;
  }
  if (weaponId === "orbitalDrones") {
    return 0xf0_c4_ff;
  }
  return fallback;
}

export function overclockXpToReachLevel(overclockXp: number, targetLevel: number): number {
  const current = deriveOverclockProgress(overclockXp);
  const target = Math.max(0, Math.floor(targetLevel));
  if (target <= current.overclockLevel) {
    return 0;
  }

  let extra = current.nextLevelXp - current.currentLevelXp;
  for (let level = current.overclockLevel + 1; level < target; level += 1) {
    extra += overclockXpRequiredForLevel(level);
  }
  return Math.max(0, extra);
}

export function addOverclockLevelsToProgress(
  progress: WeaponMasteryProgress,
  levels: number,
): WeaponMasteryProgress {
  const gained = Math.max(0, Math.floor(levels));
  const capped: WeaponMasteryProgress = {
    xp: 0,
    level: WEAPON_MASTERY_MAX_LEVEL,
    overclockXp: Math.max(0, Math.floor(progress.overclockXp)),
  };
  if (gained <= 0) {
    return capped;
  }
  const currentLevel = deriveOverclockProgress(capped.overclockXp).overclockLevel;
  return {
    ...capped,
    overclockXp: capped.overclockXp + overclockXpToReachLevel(capped.overclockXp, currentLevel + gained),
  };
}
