import { CHASSIS_SELECT_ORDER } from "../data/chassis";
import {
  CHASSIS_MASTERY_MAX_LEVEL,
  chassisEffectiveDashCooldownMs,
  chassisEffectiveMaxHp,
  clampChassisMastery,
  createDefaultChassisMastery,
  createDefaultChassisMasteryMap,
} from "../data/chassisMastery";
import type { ChassisMasteryProgress } from "../data/chassisMastery";
import { ELITE_MASTERY_XP_MULTIPLIER } from "../data/elites";
import {
  enemyMasteryXpMultiplier,
  isBossEnemyId,
  scaledMasteryXp,
} from "../data/tiers";
import {
  WEAPON_MASTERY_MAX_LEVEL,
  clampWeaponMastery,
  computeSharedBonuses,
  createDefaultWeaponMastery,
  createDefaultWeaponMasteryMap,
  masteryXpForEnemy,
  masteryXpRequiredForLevel,
  weaponMasteryDamageBonus,
} from "../data/mastery";
import type { SharedAccountBonuses, WeaponMasteryProgress } from "../data/mastery";
import {
  addOverclockLevelsToProgress,
  overclockVisualTier,
  weaponOverclockDamageBonus,
  weaponOverclockLevel,
} from "../data/overclock";
import { runObjectDamageBonus } from "../data/objects";
import { WEAPON_SELECT_ORDER } from "../data/weapons";
import { spawnExoMasteryLevelFx } from "./fx";
import type { EnemyState, GameState, WeaponRuntime } from "./types";
import { syncProjectileLifetime } from "./weaponRuntime";

export interface MasteryApplyResult {
  progress: WeaponMasteryProgress;
  levelsGained: number;
  overclockXpGained: number;
}

export interface ChassisMasteryApplyResult {
  progress: ChassisMasteryProgress;
  levelsGained: number;
}

export function cloneWeaponMasteryMap(
  source?: Record<string, WeaponMasteryProgress>,
): Record<string, WeaponMasteryProgress> {
  const cloned = createDefaultWeaponMasteryMap();
  if (!source) {
    return cloned;
  }
  for (const weaponId of WEAPON_SELECT_ORDER) {
    const progress = source[weaponId];
    if (progress) {
      cloned[weaponId] = clampWeaponMastery(progress);
    }
  }
  return cloned;
}

export function cloneChassisMasteryMap(
  source?: Record<string, ChassisMasteryProgress>,
): Record<string, ChassisMasteryProgress> {
  const cloned = createDefaultChassisMasteryMap();
  if (!source) {
    return cloned;
  }
  for (const chassisId of CHASSIS_SELECT_ORDER) {
    const progress = source[chassisId];
    if (progress) {
      cloned[chassisId] = clampChassisMastery(progress);
    }
  }
  return cloned;
}

export function applyMasteryXp(
  progress: WeaponMasteryProgress,
  gained: number,
): MasteryApplyResult {
  const current = clampWeaponMastery(progress);
  const xpGain = Math.max(0, Math.floor(gained));

  if (current.level >= WEAPON_MASTERY_MAX_LEVEL) {
    return {
      progress: {
        xp: 0,
        level: WEAPON_MASTERY_MAX_LEVEL,
        overclockXp: current.overclockXp + xpGain,
      },
      levelsGained: 0,
      overclockXpGained: xpGain,
    };
  }

  let nextLevel = current.level;
  let nextXp = current.xp + xpGain;
  let levelsGained = 0;

  while (nextLevel < WEAPON_MASTERY_MAX_LEVEL) {
    const xpToNext = masteryXpRequiredForLevel(nextLevel);
    if (nextXp < xpToNext) {
      break;
    }
    nextXp -= xpToNext;
    nextLevel += 1;
    levelsGained += 1;
  }

  if (nextLevel >= WEAPON_MASTERY_MAX_LEVEL) {
    return {
      progress: {
        xp: 0,
        level: WEAPON_MASTERY_MAX_LEVEL,
        overclockXp: current.overclockXp + nextXp,
      },
      levelsGained,
      overclockXpGained: nextXp,
    };
  }

  return {
    progress: { xp: nextXp, level: nextLevel, overclockXp: current.overclockXp },
    levelsGained,
    overclockXpGained: 0,
  };
}

export function applyChassisMasteryXp(
  progress: ChassisMasteryProgress,
  gained: number,
): ChassisMasteryApplyResult {
  const current = clampChassisMastery(progress);
  const xpGain = Math.max(0, Math.floor(gained));

  if (current.level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return {
      progress: { xp: 0, level: CHASSIS_MASTERY_MAX_LEVEL },
      levelsGained: 0,
    };
  }

  let nextLevel = current.level;
  let nextXp = current.xp + xpGain;
  let levelsGained = 0;

  while (nextLevel < CHASSIS_MASTERY_MAX_LEVEL) {
    const xpToNext = masteryXpRequiredForLevel(nextLevel);
    if (nextXp < xpToNext) {
      break;
    }
    nextXp -= xpToNext;
    nextLevel += 1;
    levelsGained += 1;
  }

  if (nextLevel >= CHASSIS_MASTERY_MAX_LEVEL) {
    return {
      progress: { xp: 0, level: CHASSIS_MASTERY_MAX_LEVEL },
      levelsGained,
    };
  }

  return {
    progress: { xp: nextXp, level: nextLevel },
    levelsGained,
  };
}

function weaponDamageFactor(
  bonuses: SharedAccountBonuses,
  progress: WeaponMasteryProgress,
): number {
  return (
    (1 + bonuses.weaponDamage) *
    (1 + weaponMasteryDamageBonus(progress.level)) *
    (1 + weaponOverclockDamageBonus(weaponOverclockLevel(progress)))
  );
}

export function applySharedBonusesToWeapon(
  weapon: WeaponRuntime,
  bonuses: SharedAccountBonuses,
  masteryLevel: number,
  overclockLevel = 0,
): void {
  weapon.damage *= 1 + bonuses.weaponDamage;
  weapon.damage *= 1 + weaponMasteryDamageBonus(masteryLevel);
  weapon.damage *= 1 + weaponOverclockDamageBonus(overclockLevel);
  weapon.range *= 1 + bonuses.weaponRange;
  if (weapon.kind === "chain") {
    weapon.bounceRange *= 1 + bonuses.weaponRange;
  }
  if (weapon.kind === "orbit") {
    weapon.orbitRadius *= 1 + bonuses.weaponRange;
    weapon.range = weapon.orbitRadius;
    weapon.rotationSpeed *= 1 + bonuses.attackSpeed;
  } else {
    weapon.fireRate *= 1 + bonuses.attackSpeed;
  }
  weapon.overclockTier = overclockVisualTier(overclockLevel);
  syncProjectileLifetime(weapon);
}

export { chassisEffectiveDashCooldownMs, chassisEffectiveMaxHp } from "../data/chassisMastery";

export function applySharedBonusesToChassis(state: GameState, bonuses: SharedAccountBonuses): void {
  const chassisLevel = chassisProgressOf(state.chassisMastery, state.chassisId).level;
  const nextMaxHp = chassisEffectiveMaxHp(state.chassisId, chassisLevel, bonuses);
  const hpRatio = state.player.maxHp > 0 ? state.player.hp / state.player.maxHp : 1;
  state.player.maxHp = nextMaxHp;
  state.player.hp = Math.min(nextMaxHp, Math.max(0, nextMaxHp * hpRatio));
  state.player.moveSpeed *= 1 + bonuses.moveSpeed;
  state.player.pickupRadius += bonuses.pickupRadius;
  state.player.dashCooldownMaxMs = chassisEffectiveDashCooldownMs(state.chassisId, bonuses);
  state.player.damageReduction = Math.min(0.9, Math.max(0, bonuses.damageReduction));
  state.runXpFactor = 1 + bonuses.runXp;
  state.sharedBonuses = { ...bonuses };
}

export function incomingPlayerDamage(state: GameState, rawDamage: number): number {
  const reduction = Math.min(0.9, Math.max(0, state.player.damageReduction));
  return Math.max(0, rawDamage) * (1 - reduction);
}

export function grantKillMasteryXp(state: GameState, enemy: EnemyState): void {
  const base = masteryXpForEnemy(enemy.defId);
  const eliteBase = enemy.isElite ? base * ELITE_MASTERY_XP_MULTIPLIER : base;
  const gained = scaledMasteryXp(
    eliteBase,
    enemyMasteryXpMultiplier(
      state.tier,
      state.highestUnlockedTier,
      state.timeMs,
      isBossEnemyId(enemy.defId),
    ),
  );
  const scaled =
    gained * (state.activeJokers.some((joker) => joker.id === "medoc" && joker.remainingMs > 0) ? 2 : 1);
  if (scaled <= 0) {
    return;
  }

  for (const weapon of state.weapons) {
    const current = state.weaponMastery[weapon.id] ?? createDefaultWeaponMastery();
    const result = applyMasteryXp(current, scaled);
    state.weaponMastery[weapon.id] = result.progress;
    const masteryGained = scaled - result.overclockXpGained;
    if (masteryGained > 0) {
      state.masteryXpGained[weapon.id] = (state.masteryXpGained[weapon.id] ?? 0) + masteryGained;
    }
    if (result.overclockXpGained > 0) {
      state.overclockXpGained[weapon.id] =
        (state.overclockXpGained[weapon.id] ?? 0) + result.overclockXpGained;
    }
  }

  const chassisCurrent = chassisProgressOf(state.chassisMastery, state.chassisId);
  if (chassisCurrent.level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return;
  }
  const chassisResult = applyChassisMasteryXp(chassisCurrent, scaled);
  state.chassisMastery[state.chassisId] = chassisResult.progress;
  const overflow = chassisOverflowXp(chassisCurrent, scaled);
  const chassisGained = Math.max(0, scaled - overflow);
  if (chassisGained > 0) {
    state.chassisMasteryXpGained += chassisGained;
  }
  if (chassisResult.levelsGained > 0) {
    spawnExoMasteryLevelFx(state, chassisResult.progress.level);
  }
}

function chassisOverflowXp(progress: ChassisMasteryProgress, gained: number): number {
  const current = clampChassisMastery(progress);
  if (current.level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return gained;
  }
  let nextLevel = current.level;
  let nextXp = current.xp + gained;
  while (nextLevel < CHASSIS_MASTERY_MAX_LEVEL) {
    const xpToNext = masteryXpRequiredForLevel(nextLevel);
    if (nextXp < xpToNext) {
      return 0;
    }
    nextXp -= xpToNext;
    nextLevel += 1;
  }
  return nextXp;
}

function progressOf(
  weapons: Record<string, WeaponMasteryProgress>,
  weaponId: string,
): WeaponMasteryProgress {
  return weapons[weaponId] ?? createDefaultWeaponMastery();
}

function chassisProgressOf(
  chassis: Record<string, ChassisMasteryProgress>,
  chassisId: string,
): ChassisMasteryProgress {
  return chassis[chassisId] ?? createDefaultChassisMastery();
}

function computeSharedFromState(state: GameState): SharedAccountBonuses {
  return computeSharedBonuses(state.weaponMastery, state.chassisMastery);
}

function applyLiveAccountStats(
  state: GameState,
  oldBonuses: SharedAccountBonuses,
  newBonuses: SharedAccountBonuses,
  oldChassisLevel: number,
  newChassisLevel: number,
): void {
  const oldMaxHp = chassisEffectiveMaxHp(state.chassisId, oldChassisLevel, oldBonuses);
  const newMaxHp = chassisEffectiveMaxHp(state.chassisId, newChassisLevel, newBonuses);
  const hpDelta = newMaxHp - oldMaxHp;
  state.player.maxHp = newMaxHp;
  state.player.hp = Math.min(newMaxHp, Math.max(0, state.player.hp + Math.max(0, hpDelta)));

  state.player.moveSpeed *=
    (1 + newBonuses.moveSpeed) / Math.max(1e-6, 1 + oldBonuses.moveSpeed);
  state.player.pickupRadius += newBonuses.pickupRadius - oldBonuses.pickupRadius;
  state.player.dashCooldownMaxMs = chassisEffectiveDashCooldownMs(state.chassisId, newBonuses);
  if (state.player.dashCooldownMs > state.player.dashCooldownMaxMs) {
    state.player.dashCooldownMs = state.player.dashCooldownMaxMs;
  }
  state.player.damageReduction = Math.min(0.9, Math.max(0, newBonuses.damageReduction));
  state.runXpFactor = 1 + newBonuses.runXp;
  state.sharedBonuses = { ...newBonuses };
}

/** Recalcule les bonus live sans écraser les upgrades de run. */
export function refreshLiveMasteryBonuses(
  state: GameState,
  nextMastery: Record<string, WeaponMasteryProgress>,
  nextChassisMastery?: Record<string, ChassisMasteryProgress>,
): void {
  const previous = cloneWeaponMasteryMap(state.weaponMastery);
  const oldBonuses = { ...state.sharedBonuses };
  const oldChassisLevel = chassisProgressOf(state.chassisMastery, state.chassisId).level;
  state.weaponMastery = cloneWeaponMasteryMap(nextMastery);
  if (nextChassisMastery) {
    state.chassisMastery = cloneChassisMasteryMap(nextChassisMastery);
  }
  const newBonuses = computeSharedFromState(state);
  const newChassisLevel = chassisProgressOf(state.chassisMastery, state.chassisId).level;

  applyLiveAccountStats(state, oldBonuses, newBonuses, oldChassisLevel, newChassisLevel);

  const rangeRatio = (1 + newBonuses.weaponRange) / Math.max(1e-6, 1 + oldBonuses.weaponRange);
  const speedRatio = (1 + newBonuses.attackSpeed) / Math.max(1e-6, 1 + oldBonuses.attackSpeed);
  const objectBonus = runObjectDamageBonus(state.runObjects);

  for (const weapon of state.weapons) {
    const oldProgress = progressOf(previous, weapon.id);
    const newProgress = progressOf(state.weaponMastery, weapon.id);
    const oldDamage = weaponDamageFactor(oldBonuses, oldProgress);
    const newDamage = weaponDamageFactor(newBonuses, newProgress);
    weapon.damage = Math.max(0, weapon.damage - objectBonus);
    weapon.damage *= newDamage / Math.max(1e-6, oldDamage);
    weapon.damage += objectBonus;
    weapon.range *= rangeRatio;
    if (weapon.kind === "chain") {
      weapon.bounceRange *= rangeRatio;
    }
    if (weapon.kind === "orbit") {
      weapon.orbitRadius *= rangeRatio;
      weapon.range = weapon.orbitRadius;
      weapon.rotationSpeed *= speedRatio;
    } else {
      weapon.fireRate *= speedRatio;
    }
    weapon.overclockTier = overclockVisualTier(weaponOverclockLevel(newProgress));
    syncProjectileLifetime(weapon);
  }
}

export function weaponsAtMasteryCap(
  source: Record<string, WeaponMasteryProgress>,
): Record<string, WeaponMasteryProgress> {
  const next = cloneWeaponMasteryMap(source);
  for (const weaponId of WEAPON_SELECT_ORDER) {
    const current = progressOf(next, weaponId);
    next[weaponId] = {
      xp: 0,
      level: WEAPON_MASTERY_MAX_LEVEL,
      overclockXp: current.overclockXp,
    };
  }
  return next;
}

export function snapshotMasteryBaseline(state: GameState): void {
  state.masteryAtRunStart = cloneWeaponMasteryMap(state.weaponMastery);
  state.chassisMasteryAtRunStart = cloneChassisMasteryMap(state.chassisMastery);
}

export function chassisAtMasteryCap(
  source: Record<string, ChassisMasteryProgress>,
): Record<string, ChassisMasteryProgress> {
  const next = cloneChassisMasteryMap(source);
  for (const chassisId of CHASSIS_SELECT_ORDER) {
    next[chassisId] = { xp: 0, level: CHASSIS_MASTERY_MAX_LEVEL };
  }
  return next;
}

export function addOverclockLevelsToWeapons(
  source: Record<string, WeaponMasteryProgress>,
  levels: number,
): Record<string, WeaponMasteryProgress> {
  const next = weaponsAtMasteryCap(source);
  for (const weaponId of WEAPON_SELECT_ORDER) {
    next[weaponId] = addOverclockLevelsToProgress(progressOf(next, weaponId), levels);
  }
  return next;
}
