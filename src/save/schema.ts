import { createDefaultChassisMasteryMap } from "../data/chassisMastery";
import {
  computeSharedBonuses,
  createDefaultWeaponMasteryMap,
  serializeSharedBonuses,
} from "../data/mastery";
import { createDefaultBossFirstKillCredits } from "../data/credits";
import type { BossFirstKillCredits } from "../data/credits";
import { DEFAULT_DIFFICULTY_TIER } from "../data/tiers";

export type { BossFirstKillCredits };

export const SAVE_SCHEMA_VERSION_V1 = 1 as const;
export const SAVE_SCHEMA_VERSION = 2 as const;
export const SAVE_STORAGE_KEY = "singularity.save";
export const SAVE_BACKUP_KEY = "singularity.save.backup";

export interface WeaponProgress {
  xp: number;
  level: number;
  overclockXp: number;
}

export interface ChassisProgress {
  xp: number;
  level: number;
}

export interface SaveStats {
  runs: number;
  kills: number;
  bestTimeMs: number;
}

export interface SaveAccountV1 {
  highestTierCleared: number;
  highestUnlockedTier: number;
  selectedTier: number;
  sharedBonuses: Record<string, number>;
}

export interface SaveAccount extends SaveAccountV1 {
  credits: number;
  bossFirstKillCredits: BossFirstKillCredits;
}

export interface SaveDataV1 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION_V1;
  stats: SaveStats;
  weapons: Record<string, WeaponProgress>;
  chassis: Record<string, ChassisProgress>;
  account: SaveAccountV1;
}

export interface SaveDataV2 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  stats: SaveStats;
  weapons: Record<string, WeaponProgress>;
  chassis: Record<string, ChassisProgress>;
  account: SaveAccount;
}

export type SaveData = SaveDataV2;

export function createDefaultWeaponProgress(): WeaponProgress {
  return { xp: 0, level: 1, overclockXp: 0 };
}

export {
  claimBossFirstKillCredit,
  cloneBossFirstKillCredits,
  createDefaultBossFirstKillCredits,
  hasBossFirstKillCredit,
} from "../data/credits";

export function createDefaultSave(): SaveData {
  const weapons = createDefaultWeaponMasteryMap();
  const chassis = createDefaultChassisMasteryMap();
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    stats: {
      runs: 0,
      kills: 0,
      bestTimeMs: 0,
    },
    weapons,
    chassis,
    account: {
      highestTierCleared: 0,
      highestUnlockedTier: DEFAULT_DIFFICULTY_TIER,
      selectedTier: DEFAULT_DIFFICULTY_TIER,
      sharedBonuses: serializeSharedBonuses(computeSharedBonuses(weapons, chassis)),
      credits: 0,
      bossFirstKillCredits: createDefaultBossFirstKillCredits(),
    },
  };
}
