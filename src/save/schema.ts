import { createDefaultChassisMasteryMap } from "../data/chassisMastery";
import {
  computeSharedBonuses,
  createDefaultWeaponMasteryMap,
  serializeSharedBonuses,
} from "../data/mastery";
import { DEFAULT_DIFFICULTY_TIER } from "../data/tiers";

export const SAVE_SCHEMA_VERSION = 1 as const;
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

export interface SaveAccount {
  highestTierCleared: number;
  highestUnlockedTier: number;
  selectedTier: number;
  sharedBonuses: Record<string, number>;
}

export interface SaveDataV1 {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  stats: SaveStats;
  weapons: Record<string, WeaponProgress>;
  chassis: Record<string, ChassisProgress>;
  account: SaveAccount;
}

export type SaveData = SaveDataV1;

export function createDefaultWeaponProgress(): WeaponProgress {
  return { xp: 0, level: 1, overclockXp: 0 };
}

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
    },
  };
}
