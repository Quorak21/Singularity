import { CHASSIS, CHASSIS_SELECT_ORDER, DEFAULT_CHASSIS_ID } from "./chassis";
import {
  MASTERY_MILESTONE_STEP,
  WEAPON_MASTERY_MAX_LEVEL,
  masteryXpRequiredForLevel,
} from "./mastery";

export const CHASSIS_MASTERY_MAX_LEVEL = WEAPON_MASTERY_MAX_LEVEL;
export const CHASSIS_MASTERY_HP_PER_LEVEL = 0.005;
export const CHASSIS_MASTERY_HP_AT_CAP = 0.5;
export const EXOSKELETON_BASE_SLOT_CAP = 2;
export const EXOSKELETON_SLOT_LEVEL_STEP = 25;

/** Plafond de slots armes / modules selon le niveau persistant de l'exo-squelette actif. */
export function getExoskeletonSlotCap(level: number): number {
  const clamped = Math.min(
    CHASSIS_MASTERY_MAX_LEVEL,
    Math.max(1, Math.floor(level)),
  );
  return EXOSKELETON_BASE_SLOT_CAP + Math.floor(clamped / EXOSKELETON_SLOT_LEVEL_STEP);
}

export interface ChassisMasteryProgress {
  xp: number;
  level: number;
}

export const PROTOTYPE_HP_PER_ODD = 5;
export const PROTOTYPE_DASH_PER_EVEN = 0.02;
export const VOLT_DR_PER_ODD = 0.03;
export const VOLT_MOVE_PER_EVEN = 0.02;
export const BASTION_REGEN_PER_ODD = 0.2;
export const BASTION_NANOREPAIR_PER_EVEN = 3;

export interface ChassisSharedBonuses {
  maxHp: number;
  dashCooldownReduction: number;
  damageReduction: number;
  moveSpeed: number;
  hpRegenPerSec: number;
  nanorepairHeal: number;
}

export interface ChassisEffectiveStats {
  maxHp: number;
  moveSpeed: number;
  dashCooldownMs: number;
}

export interface ChassisRunBonusInput {
  maxHp: number;
  moveSpeed: number;
  dashCooldownReduction: number;
}


export function createDefaultChassisMastery(): ChassisMasteryProgress {
  return { xp: 0, level: 1 };
}

export function clampChassisMastery(progress: ChassisMasteryProgress): ChassisMasteryProgress {
  const level = Math.min(
    CHASSIS_MASTERY_MAX_LEVEL,
    Math.max(1, Math.floor(progress.level)),
  );
  if (level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return { xp: 0, level: CHASSIS_MASTERY_MAX_LEVEL };
  }
  const xp = Number.isFinite(progress.xp) ? Math.max(0, Math.floor(progress.xp)) : 0;
  const xpCap = Math.max(0, masteryXpRequiredForLevel(level) - 1);
  return {
    xp: Math.min(xpCap, Math.min(Number.MAX_SAFE_INTEGER, xp)),
    level,
  };
}

export function createDefaultChassisMasteryMap(): Record<string, ChassisMasteryProgress> {
  const chassis: Record<string, ChassisMasteryProgress> = {};
  for (const chassisId of CHASSIS_SELECT_ORDER) {
    chassis[chassisId] = createDefaultChassisMastery();
  }
  return chassis;
}

/**
 * Bonus de PV propre à l'exo-squelette :
 * +0,5 % par niveau de 2 à 99, puis +1 % au niveau 100 pour un total exact de +50 %.
 */
export function chassisMasteryHpBonus(level: number): number {
  const safeLevel = Math.min(
    CHASSIS_MASTERY_MAX_LEVEL,
    Math.max(1, Math.floor(level)),
  );
  if (safeLevel >= CHASSIS_MASTERY_MAX_LEVEL) {
    return CHASSIS_MASTERY_HP_AT_CAP;
  }
  return CHASSIS_MASTERY_HP_PER_LEVEL * (safeLevel - 1);
}

function milestoneParityCount(level: number, parity: "odd" | "even"): number {
  const capped = Math.min(CHASSIS_MASTERY_MAX_LEVEL, Math.max(1, Math.floor(level)));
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

function chassisLevelOf(
  chassis: Record<string, ChassisMasteryProgress | undefined>,
  chassisId: string,
): number {
  return chassis[chassisId]?.level ?? 1;
}

/** Bonus partagés dérivés uniquement des niveaux d'exo-squelettes. */
export function computeChassisSharedBonuses(
  chassis: Record<string, ChassisMasteryProgress | undefined>,
): ChassisSharedBonuses {
  const prototypeLevel = chassisLevelOf(chassis, "prototype");
  const voltLevel = chassisLevelOf(chassis, "volt");
  const bastionLevel = chassisLevelOf(chassis, "bastion");

  return {
    maxHp: milestoneParityCount(prototypeLevel, "odd") * PROTOTYPE_HP_PER_ODD,
    dashCooldownReduction: milestoneParityCount(prototypeLevel, "even") * PROTOTYPE_DASH_PER_EVEN,
    damageReduction: milestoneParityCount(voltLevel, "odd") * VOLT_DR_PER_ODD,
    moveSpeed: milestoneParityCount(voltLevel, "even") * VOLT_MOVE_PER_EVEN,
    hpRegenPerSec: milestoneParityCount(bastionLevel, "odd") * BASTION_REGEN_PER_ODD,
    nanorepairHeal: milestoneParityCount(bastionLevel, "even") * BASTION_NANOREPAIR_PER_EVEN,
  };
}

function chassisDefOf(chassisId: string) {
  return CHASSIS[chassisId] ?? CHASSIS[DEFAULT_CHASSIS_ID];
}

/** PV max effectifs au lancement : base × bonus propre + PV max partagés. */
export function chassisEffectiveMaxHp(
  chassisId: string,
  chassisLevel: number,
  bonuses: Pick<ChassisRunBonusInput, "maxHp">,
): number {
  const baseHp = chassisDefOf(chassisId)?.maxHp ?? 100;
  return baseHp * (1 + chassisMasteryHpBonus(chassisLevel)) + bonuses.maxHp;
}

export function chassisEffectiveMoveSpeed(
  chassisId: string,
  bonuses: Pick<ChassisRunBonusInput, "moveSpeed">,
): number {
  const baseSpeed = chassisDefOf(chassisId)?.moveSpeed ?? 210;
  return baseSpeed * (1 + bonuses.moveSpeed);
}

export function chassisEffectiveDashCooldownMs(
  chassisId: string,
  bonuses: Pick<ChassisRunBonusInput, "dashCooldownReduction">,
): number {
  const base = chassisDefOf(chassisId)?.dashCooldownMs ?? 3000;
  const reduction = Math.min(0.9, Math.max(0, bonuses.dashCooldownReduction));
  return base * (1 - reduction);
}

/** Stats effectives identiques à celles appliquées au début de run. */
export function chassisEffectiveRunStats(
  chassisId: string,
  chassisLevel: number,
  bonuses: ChassisRunBonusInput,
): ChassisEffectiveStats {
  return {
    maxHp: chassisEffectiveMaxHp(chassisId, chassisLevel, bonuses),
    moveSpeed: chassisEffectiveMoveSpeed(chassisId, bonuses),
    dashCooldownMs: chassisEffectiveDashCooldownMs(chassisId, bonuses),
  };
}
