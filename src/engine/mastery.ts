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
import { WEAPON_SELECT_ORDER } from "../data/weapons";
import type { GameState, WeaponRuntime } from "./types";
import { syncProjectileLifetime } from "./weaponRuntime";

export interface MasteryApplyResult {
  progress: WeaponMasteryProgress;
  levelsGained: number;
  overclockXpGained: number;
}

export function cloneWeaponMasteryMap(
  source?: Record<string, WeaponMasteryProgress>,
): Record<string, WeaponMasteryProgress> {
  const cloned = createDefaultWeaponMasteryMap();
  if (!source) {
    return cloned;
  }
  for (const [weaponId, progress] of Object.entries(source)) {
    cloned[weaponId] = clampWeaponMastery(progress);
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

export function applySharedBonusesToChassis(state: GameState, bonuses: SharedAccountBonuses): void {
  state.player.maxHp += bonuses.maxHp;
  state.player.hp = state.player.maxHp;
  state.player.pickupRadius += bonuses.pickupRadius;
  state.runXpFactor = 1 + bonuses.runXp;
  state.sharedBonuses = { ...bonuses };
}

export function grantKillMasteryXp(state: GameState, enemyId: string): void {
  const gained = masteryXpForEnemy(enemyId);
  if (gained <= 0) {
    return;
  }

  for (const weapon of state.weapons) {
    const current = state.weaponMastery[weapon.id] ?? createDefaultWeaponMastery();
    const result = applyMasteryXp(current, gained);
    state.weaponMastery[weapon.id] = result.progress;
    const masteryGained = gained - result.overclockXpGained;
    if (masteryGained > 0) {
      state.masteryXpGained[weapon.id] = (state.masteryXpGained[weapon.id] ?? 0) + masteryGained;
    }
    if (result.overclockXpGained > 0) {
      state.overclockXpGained[weapon.id] =
        (state.overclockXpGained[weapon.id] ?? 0) + result.overclockXpGained;
    }
  }
}

function progressOf(
  weapons: Record<string, WeaponMasteryProgress>,
  weaponId: string,
): WeaponMasteryProgress {
  return weapons[weaponId] ?? createDefaultWeaponMastery();
}

/** Recalcule les bonus live sans écraser les upgrades de run. */
export function refreshLiveMasteryBonuses(
  state: GameState,
  nextMastery: Record<string, WeaponMasteryProgress>,
): void {
  const previous = cloneWeaponMasteryMap(state.weaponMastery);
  const oldBonuses = { ...state.sharedBonuses };
  state.weaponMastery = cloneWeaponMasteryMap(nextMastery);
  const newBonuses = computeSharedFromState(state);

  const hpDelta = newBonuses.maxHp - oldBonuses.maxHp;
  state.player.maxHp += hpDelta;
  if (hpDelta > 0) {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + hpDelta);
  } else {
    state.player.hp = Math.min(state.player.hp, state.player.maxHp);
  }
  state.player.pickupRadius += newBonuses.pickupRadius - oldBonuses.pickupRadius;
  state.runXpFactor = 1 + newBonuses.runXp;
  state.sharedBonuses = { ...newBonuses };

  const rangeRatio = (1 + newBonuses.weaponRange) / Math.max(1e-6, 1 + oldBonuses.weaponRange);
  const speedRatio = (1 + newBonuses.attackSpeed) / Math.max(1e-6, 1 + oldBonuses.attackSpeed);

  for (const weapon of state.weapons) {
    const oldProgress = progressOf(previous, weapon.id);
    const newProgress = progressOf(state.weaponMastery, weapon.id);
    const oldDamage = weaponDamageFactor(oldBonuses, oldProgress);
    const newDamage = weaponDamageFactor(newBonuses, newProgress);
    weapon.damage *= newDamage / Math.max(1e-6, oldDamage);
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

function computeSharedFromState(state: GameState): SharedAccountBonuses {
  return computeSharedBonuses(state.weaponMastery);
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
