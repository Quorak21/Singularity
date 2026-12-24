import {
  WEAPON_MASTERY_MAX_LEVEL,
  clampWeaponMastery,
  createDefaultWeaponMastery,
  createDefaultWeaponMasteryMap,
  masteryXpForEnemy,
  masteryXpRequiredForLevel,
  weaponMasteryDamageBonus,
} from "../data/mastery";
import type { SharedAccountBonuses, WeaponMasteryProgress } from "../data/mastery";
import type { GameState, WeaponRuntime } from "./types";
import { syncProjectileLifetime } from "./weaponRuntime";

export interface MasteryApplyResult {
  progress: WeaponMasteryProgress;
  levelsGained: number;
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
  if (current.level >= WEAPON_MASTERY_MAX_LEVEL) {
    return {
      progress: { xp: 0, level: WEAPON_MASTERY_MAX_LEVEL, overclockXp: current.overclockXp },
      levelsGained: 0,
    };
  }

  let nextLevel = current.level;
  let nextXp = current.xp + Math.max(0, Math.floor(gained));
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
      progress: { xp: 0, level: WEAPON_MASTERY_MAX_LEVEL, overclockXp: current.overclockXp },
      levelsGained,
    };
  }

  return {
    progress: { xp: nextXp, level: nextLevel, overclockXp: current.overclockXp },
    levelsGained,
  };
}

export function applySharedBonusesToWeapon(
  weapon: WeaponRuntime,
  bonuses: SharedAccountBonuses,
  masteryLevel: number,
): void {
  weapon.damage *= 1 + bonuses.weaponDamage;
  weapon.damage *= 1 + weaponMasteryDamageBonus(masteryLevel);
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
    if (current.level >= WEAPON_MASTERY_MAX_LEVEL) {
      continue;
    }
    const result = applyMasteryXp(current, gained);
    state.weaponMastery[weapon.id] = result.progress;
    state.masteryXpGained[weapon.id] = (state.masteryXpGained[weapon.id] ?? 0) + gained;
  }
}
