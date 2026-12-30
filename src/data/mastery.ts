import { computeChassisSharedBonuses } from "./chassisMastery";
import type { ChassisMasteryProgress } from "./chassisMastery";
import { WEAPON_SELECT_ORDER } from "./weapons";

export const WEAPON_MASTERY_MAX_LEVEL = 100;
export const MASTERY_MILESTONE_STEP = 10;
export const WEAPON_MASTERY_DAMAGE_PER_LEVEL = 0.005;

export interface WeaponMasteryProgress {
  xp: number;
  level: number;
  overclockXp: number;
}

export interface SharedAccountBonuses {
  weaponDamage: number;
  weaponRange: number;
  attackSpeed: number;
  runXp: number;
  moveSpeed: number;
  pickupRadius: number;
  maxHp: number;
  dashCooldownReduction: number;
  damageReduction: number;
  hpRegenPerSec: number;
  nanorepairHeal: number;
}

/** XP de maîtrise par kill, selon l'archétype. */
export const ENEMY_MASTERY_XP: Record<string, number> = {
  scrapDrone: 8,
  shooter: 15,
  sniper: 30,
  relay: 30,
  jammer: 30,
  broyeur: 120,
  noyauOmega: 240,
};

export const PULSE_DAMAGE_PER_ODD = 0.03;
export const PULSE_RANGE_PER_EVEN = 0.03;
export const TESLA_SPEED_PER_ODD = 0.02;
export const TESLA_RUN_XP_PER_EVEN = 0.03;
export const DRONES_MOVE_SPEED_PER_ODD = 0.02;
export const DRONES_PICKUP_PER_EVEN = 4;
const WEAPON_MASTERY_DAMAGE_AT_CAP = 0.5;

/** XP de maîtrise pour passer du niveau `level` au suivant. */
export function masteryXpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return Math.floor(80 * safeLevel ** 1.5);
}

export function createDefaultWeaponMastery(): WeaponMasteryProgress {
  return { xp: 0, level: 1, overclockXp: 0 };
}

function clampSafeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)));
}

export function clampWeaponMastery(progress: WeaponMasteryProgress): WeaponMasteryProgress {
  const level = Math.min(
    WEAPON_MASTERY_MAX_LEVEL,
    Math.max(1, Math.floor(progress.level)),
  );
  const overclockXp = clampSafeNonNegativeInt(progress.overclockXp);
  if (level >= WEAPON_MASTERY_MAX_LEVEL) {
    return { xp: 0, level: WEAPON_MASTERY_MAX_LEVEL, overclockXp };
  }
  const xpCap = Math.max(0, masteryXpRequiredForLevel(level) - 1);
  return {
    xp: Math.min(xpCap, clampSafeNonNegativeInt(progress.xp)),
    level,
    overclockXp,
  };
}

export function masteryXpForEnemy(enemyId: string): number {
  return ENEMY_MASTERY_XP[enemyId] ?? 0;
}

/**
 * Bonus de dégâts propre à l'arme :
 * +0,5 % par niveau de 2 à 99, puis +1 % au niveau 100 pour un total exact de +50 %.
 */
export function weaponMasteryDamageBonus(level: number): number {
  const safeLevel = Math.min(
    WEAPON_MASTERY_MAX_LEVEL,
    Math.max(1, Math.floor(level)),
  );
  if (safeLevel >= WEAPON_MASTERY_MAX_LEVEL) {
    return WEAPON_MASTERY_DAMAGE_AT_CAP;
  }
  return WEAPON_MASTERY_DAMAGE_PER_LEVEL * (safeLevel - 1);
}

export function nextMasteryMilestone(level: number): number | null {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel >= WEAPON_MASTERY_MAX_LEVEL) {
    return null;
  }
  return Math.min(
    WEAPON_MASTERY_MAX_LEVEL,
    (Math.floor(safeLevel / MASTERY_MILESTONE_STEP) + 1) * MASTERY_MILESTONE_STEP,
  );
}

export function unlockedMasteryMilestones(fromLevel: number, toLevel: number): Array<number> {
  const start = Math.max(1, Math.floor(fromLevel));
  const end = Math.min(WEAPON_MASTERY_MAX_LEVEL, Math.max(1, Math.floor(toLevel)));
  const unlocked: Array<number> = [];
  for (let milestone = MASTERY_MILESTONE_STEP; milestone <= end; milestone += MASTERY_MILESTONE_STEP) {
    if (start < milestone && end >= milestone) {
      unlocked.push(milestone);
    }
  }
  return unlocked;
}

function milestoneParityCount(level: number, parity: "odd" | "even"): number {
  const capped = Math.min(WEAPON_MASTERY_MAX_LEVEL, Math.max(1, Math.floor(level)));
  let count = 0;
  for (let milestone = MASTERY_MILESTONE_STEP; milestone <= capped; milestone += MASTERY_MILESTONE_STEP) {
    const index = milestone / MASTERY_MILESTONE_STEP;
    const isOdd = index % 2 === 1;
    if ((parity === "odd" && isOdd) || (parity === "even" && !isOdd)) {
      count += 1;
    }
  }
  return count;
}

function weaponLevelOf(
  weapons: Record<string, WeaponMasteryProgress | undefined>,
  weaponId: string,
): number {
  return weapons[weaponId]?.level ?? 1;
}

/** Bonus partagés dérivés uniquement des niveaux d'armes et d'exo-squelettes, jamais d'un cache. */
export function computeSharedBonuses(
  weapons: Record<string, WeaponMasteryProgress | undefined>,
  chassis: Record<string, ChassisMasteryProgress | undefined> = {},
): SharedAccountBonuses {
  const pulseLevel = weaponLevelOf(weapons, "pulse");
  const teslaLevel = weaponLevelOf(weapons, "teslaArc");
  const dronesLevel = weaponLevelOf(weapons, "orbitalDrones");
  const chassisBonuses = computeChassisSharedBonuses(chassis);

  return {
    weaponDamage: milestoneParityCount(pulseLevel, "odd") * PULSE_DAMAGE_PER_ODD,
    weaponRange: milestoneParityCount(pulseLevel, "even") * PULSE_RANGE_PER_EVEN,
    attackSpeed: milestoneParityCount(teslaLevel, "odd") * TESLA_SPEED_PER_ODD,
    runXp: milestoneParityCount(teslaLevel, "even") * TESLA_RUN_XP_PER_EVEN,
    moveSpeed:
      milestoneParityCount(dronesLevel, "odd") * DRONES_MOVE_SPEED_PER_ODD + chassisBonuses.moveSpeed,
    pickupRadius: milestoneParityCount(dronesLevel, "even") * DRONES_PICKUP_PER_EVEN,
    maxHp: chassisBonuses.maxHp,
    dashCooldownReduction: chassisBonuses.dashCooldownReduction,
    damageReduction: chassisBonuses.damageReduction,
    hpRegenPerSec: chassisBonuses.hpRegenPerSec,
    nanorepairHeal: chassisBonuses.nanorepairHeal,
  };
}

export function serializeSharedBonuses(bonuses: SharedAccountBonuses): Record<string, number> {
  return {
    weaponDamage: bonuses.weaponDamage,
    weaponRange: bonuses.weaponRange,
    attackSpeed: bonuses.attackSpeed,
    runXp: bonuses.runXp,
    moveSpeed: bonuses.moveSpeed,
    pickupRadius: bonuses.pickupRadius,
    maxHp: bonuses.maxHp,
    dashCooldownReduction: bonuses.dashCooldownReduction,
    damageReduction: bonuses.damageReduction,
    hpRegenPerSec: bonuses.hpRegenPerSec,
    nanorepairHeal: bonuses.nanorepairHeal,
  };
}

export function createDefaultWeaponMasteryMap(): Record<string, WeaponMasteryProgress> {
  const weapons: Record<string, WeaponMasteryProgress> = {};
  for (const weaponId of WEAPON_SELECT_ORDER) {
    weapons[weaponId] = createDefaultWeaponMastery();
  }
  return weapons;
}
