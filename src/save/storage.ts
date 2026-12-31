import { clampChassisMastery, createDefaultChassisMastery } from "../data/chassisMastery";
import type { ChassisMasteryProgress } from "../data/chassisMastery";
import {
  clampWeaponMastery,
  computeSharedBonuses,
  serializeSharedBonuses,
} from "../data/mastery";
import type { WeaponMasteryProgress } from "../data/mastery";
import { CHASSIS_SELECT_ORDER } from "../data/chassis";
import {
  createDefaultBossFirstKillCredits,
  normalizeBossFirstKillTiers,
} from "../data/credits";
import type { BossFirstKillCredits } from "../data/credits";
import {
  DEFAULT_DIFFICULTY_TIER,
  MAX_DIFFICULTY_TIER,
  clampDifficultyTier,
  clampSelectedTier,
} from "../data/tiers";
import { WEAPON_SELECT_ORDER } from "../data/weapons";
import {
  SAVE_BACKUP_KEY,
  SAVE_SCHEMA_VERSION,
  SAVE_SCHEMA_VERSION_V1,
  SAVE_STORAGE_KEY,
  claimBossFirstKillCredit,
  cloneBossFirstKillCredits,
  createDefaultSave,
  createDefaultWeaponProgress,
} from "./schema";
import type { ChassisProgress, SaveData, SaveDataV1, WeaponProgress } from "./schema";

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

type JsonValue = string | number | boolean | null | Array<JsonValue> | JsonObject;

interface JsonObject {
  [key: string]: JsonValue | undefined;
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asNonNegativeInt(value: unknown, fallback: number): number {
  const n = asFiniteNumber(value, fallback);
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(n)));
}

function normalizeBossFirstKillCredits(value: unknown): BossFirstKillCredits {
  if (!isRecord(value)) {
    return createDefaultBossFirstKillCredits();
  }
  return {
    miniBossTiers: normalizeBossFirstKillTiers(value.miniBossTiers),
    bigBossTiers: normalizeBossFirstKillTiers(value.bigBossTiers),
  };
}

function parseWeaponProgress(value: unknown): WeaponProgress {
  const fallback = createDefaultWeaponProgress();
  if (!isRecord(value)) {
    return fallback;
  }
  return clampWeaponMastery({
    xp: asNonNegativeInt(value.xp, fallback.xp),
    level: Math.max(1, asNonNegativeInt(value.level, fallback.level)),
    overclockXp: asNonNegativeInt(value.overclockXp, fallback.overclockXp),
  });
}

function parseChassisProgress(value: unknown): ChassisProgress {
  const fallback = createDefaultChassisMastery();
  if (!isRecord(value)) {
    return fallback;
  }
  return clampChassisMastery({
    xp: asNonNegativeInt(value.xp, fallback.xp),
    level: Math.max(1, asNonNegativeInt(value.level, fallback.level)),
  });
}

function parseProgressMap<T>(
  value: unknown,
  parseEntry: (entry: unknown) => T,
  defaults: Record<string, T>,
  allowedIds: ReadonlyArray<string>,
): Record<string, T> {
  const result: Record<string, T> = { ...defaults };
  if (!isRecord(value)) {
    return result;
  }
  for (const id of allowedIds) {
    if (Object.hasOwn(value, id)) {
      result[id] = parseEntry(value[id]);
    }
  }
  return result;
}

function parseSharedProgress(raw: JsonObject): Omit<SaveDataV1, "schemaVersion"> {
  const defaults = createDefaultSave();
  const stats = isRecord(raw.stats) ? raw.stats : {};
  const account = isRecord(raw.account) ? raw.account : {};
  const weapons = parseProgressMap(
    raw.weapons,
    parseWeaponProgress,
    defaults.weapons,
    WEAPON_SELECT_ORDER,
  );
  const chassis = parseProgressMap(
    raw.chassis,
    parseChassisProgress,
    defaults.chassis,
    CHASSIS_SELECT_ORDER,
  );
  const highestUnlockedTier = clampDifficultyTier(
    asNonNegativeInt(account.highestUnlockedTier, defaults.account.highestUnlockedTier),
  );

  return {
    stats: {
      runs: asNonNegativeInt(stats.runs, defaults.stats.runs),
      kills: asNonNegativeInt(stats.kills, defaults.stats.kills),
      bestTimeMs: asNonNegativeInt(stats.bestTimeMs, defaults.stats.bestTimeMs),
    },
    weapons,
    chassis,
    account: {
      highestTierCleared: asNonNegativeInt(account.highestTierCleared, defaults.account.highestTierCleared),
      highestUnlockedTier,
      selectedTier: clampSelectedTier(
        asNonNegativeInt(account.selectedTier, defaults.account.selectedTier),
        highestUnlockedTier,
      ),
      sharedBonuses: serializeSharedBonuses(computeSharedBonuses(weapons, chassis)),
    },
  };
}

/** Normalise une sauvegarde v1 partielle. */
export function normalizeSaveV1(raw: JsonObject): SaveDataV1 {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION_V1,
    ...parseSharedProgress(raw),
  };
}

/** Passe une save v1 normalisée en v2 : Crédits à 0, flags de premier kill vides. */
export function upgradeSaveV1ToV2(save: SaveDataV1): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    stats: { ...save.stats },
    weapons: { ...save.weapons },
    chassis: { ...save.chassis },
    account: {
      ...save.account,
      credits: 0,
      bossFirstKillCredits: normalizeBossFirstKillCredits(undefined),
    },
  };
}

/** Normalise une sauvegarde v2 partielle ou déjà migrée. */
export function normalizeSaveV2(raw: JsonObject): SaveData {
  const defaults = createDefaultSave();
  const shared = parseSharedProgress(raw);
  const account = isRecord(raw.account) ? raw.account : {};
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    stats: shared.stats,
    weapons: shared.weapons,
    chassis: shared.chassis,
    account: {
      ...shared.account,
      credits: asNonNegativeInt(account.credits, defaults.account.credits),
      bossFirstKillCredits: normalizeBossFirstKillCredits(account.bossFirstKillCredits),
    },
  };
}

function numericSchemaVersion(version: unknown): number | undefined {
  if (typeof version === "number" && Number.isFinite(version)) {
    return version;
  }
  if (typeof version === "string" && version.trim() !== "") {
    const parsed = Number(version);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function isSupportedSchemaVersion(version: unknown): boolean {
  if (version === undefined) {
    return true;
  }
  const numericVersion = numericSchemaVersion(version);
  if (numericVersion === SAVE_SCHEMA_VERSION) {
    return true;
  }
  return numericVersion !== undefined && numericVersion <= SAVE_SCHEMA_VERSION;
}

/**
 * Point d'entrée de migration. La v1 se convertit en v2 (Crédits à 0) ;
 * toute version inconnue ou future retombe sur une save saine.
 */
export function migrateSave(raw: unknown): SaveData {
  if (!isRecord(raw)) {
    return createDefaultSave();
  }

  const version = raw.schemaVersion;
  if (!isSupportedSchemaVersion(version)) {
    return createDefaultSave();
  }

  const numericVersion = version === undefined ? SAVE_SCHEMA_VERSION_V1 : numericSchemaVersion(version);
  if (numericVersion === undefined || numericVersion <= SAVE_SCHEMA_VERSION_V1) {
    return upgradeSaveV1ToV2(normalizeSaveV1(raw));
  }
  return normalizeSaveV2(raw);
}

export type SaveReadStatus = "missing" | "ok" | "unreadable";

export interface SaveReadResult {
  status: SaveReadStatus;
  save: SaveData;
  raw: string | null;
}

export const SAVE_UNREADABLE_WARNING =
  "Sauvegarde illisible : singularity.save est conservée telle quelle.";
export const SAVE_WRITE_REFUSED_WARNING =
  "Écriture refusée : singularity.save illisible n'est pas écrasée.";

/** Lit le JSON stocké sans jamais le remplacer. */
export function inspectSaveText(text: string | null): SaveReadResult {
  if (text === null || text.trim() === "") {
    return { status: "missing", save: createDefaultSave(), raw: text };
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!isRecord(parsed) || !isSupportedSchemaVersion(parsed.schemaVersion)) {
      return { status: "unreadable", save: createDefaultSave(), raw: text };
    }
    return { status: "ok", save: migrateSave(parsed), raw: text };
  } catch {
    return { status: "unreadable", save: createDefaultSave(), raw: text };
  }
}

export function parseSaveJson(text: string | null): SaveData {
  return inspectSaveText(text).save;
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

function readRawSave(storage: StorageLike): string | null {
  return storage.getItem(SAVE_STORAGE_KEY);
}

function backupRawSave(storage: StorageLike, raw: string): void {
  storage.setItem(SAVE_BACKUP_KEY, raw);
}

export function loadSave(storage: StorageLike = localStorage): SaveData {
  try {
    const inspected = inspectSaveText(readRawSave(storage));
    if (inspected.status === "unreadable") {
      console.warn(SAVE_UNREADABLE_WARNING);
    }
    return inspected.save;
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(save: SaveData, storage: StorageLike = localStorage): void {
  try {
    const raw = readRawSave(storage);
    const next = serializeSave(save);
    if (raw !== null && raw.trim() !== "") {
      const inspected = inspectSaveText(raw);
      if (inspected.status === "unreadable") {
        console.warn(SAVE_WRITE_REFUSED_WARNING);
        return;
      }
      if (raw !== next) {
        backupRawSave(storage, raw);
      }
    }
    storage.setItem(SAVE_STORAGE_KEY, next);
  } catch {
    // Quota, mode privé, ou stockage indisponible : la run reste jouable.
  }
}

export function resetSave(storage: StorageLike = localStorage): SaveData {
  const save = createDefaultSave();
  try {
    const raw = readRawSave(storage);
    if (raw !== null && raw.trim() !== "") {
      backupRawSave(storage, raw);
    }
    storage.setItem(SAVE_STORAGE_KEY, serializeSave(save));
  } catch {
    // Quota, mode privé, ou stockage indisponible : le reset reste local.
  }
  return save;
}

export function withComputedSharedBonuses(save: SaveData): SaveData {
  return {
    ...save,
    account: {
      ...save.account,
      sharedBonuses: serializeSharedBonuses(computeSharedBonuses(save.weapons, save.chassis)),
      credits: save.account.credits,
      bossFirstKillCredits: cloneBossFirstKillCredits(save.account.bossFirstKillCredits),
    },
  };
}

export function applyRunMastery(
  save: SaveData,
  mastery: Record<string, WeaponMasteryProgress>,
  chassisMastery?: Record<string, ChassisMasteryProgress>,
): SaveData {
  const weapons: Record<string, WeaponProgress> = { ...save.weapons };
  for (const weaponId of WEAPON_SELECT_ORDER) {
    const progress = mastery[weaponId];
    if (progress) {
      weapons[weaponId] = clampWeaponMastery(progress);
    }
  }
  const chassis: Record<string, ChassisProgress> = { ...save.chassis };
  if (chassisMastery) {
    for (const chassisId of CHASSIS_SELECT_ORDER) {
      const progress = chassisMastery[chassisId];
      if (progress) {
        chassis[chassisId] = clampChassisMastery(progress);
      }
    }
  }
  return withComputedSharedBonuses({
    ...save,
    weapons,
    chassis,
  });
}

export interface RunResult {
  kills: number;
  timeMs: number;
}

export function applyRunResult(save: SaveData, result: RunResult): SaveData {
  return {
    ...save,
    stats: {
      runs: save.stats.runs + 1,
      kills: save.stats.kills + Math.max(0, Math.floor(result.kills)),
      bestTimeMs: Math.max(save.stats.bestTimeMs, Math.max(0, Math.floor(result.timeMs))),
    },
  };
}

export interface RunCreditResult {
  credits: number;
  tier: number;
  miniBossFirstKill: boolean;
  bigBossFirstKill: boolean;
}

/** Ajoute les Crédits de la run et enregistre les premiers kills de palier. */
export function applyRunCredits(save: SaveData, result: RunCreditResult): SaveData {
  let flags = cloneBossFirstKillCredits(save.account.bossFirstKillCredits);
  if (result.miniBossFirstKill) {
    flags = claimBossFirstKillCredit(flags, "miniBoss", result.tier);
  }
  if (result.bigBossFirstKill) {
    flags = claimBossFirstKillCredit(flags, "bigBoss", result.tier);
  }
  return {
    ...save,
    account: {
      ...save.account,
      credits: save.account.credits + Math.max(0, Math.floor(result.credits)),
      bossFirstKillCredits: flags,
    },
  };
}

export function setSelectedTier(save: SaveData, tier: number): SaveData {
  return {
    ...save,
    account: {
      ...save.account,
      selectedTier: clampSelectedTier(tier, save.account.highestUnlockedTier),
    },
  };
}

export function unlockDifficultyTier(save: SaveData, tier: number): SaveData {
  const highestUnlockedTier = Math.max(
    save.account.highestUnlockedTier,
    clampDifficultyTier(tier),
  );
  return {
    ...save,
    account: {
      ...save.account,
      highestUnlockedTier,
      selectedTier: clampSelectedTier(save.account.selectedTier, highestUnlockedTier),
    },
  };
}

export interface VictoryTierUnlock {
  save: SaveData;
  justUnlockedTier2: boolean;
}

/** Victoire Palier 1 contre le Noyau Oméga : débloque le Palier 2. */
export function applyVictoryTierUnlock(save: SaveData, runTier: number): VictoryTierUnlock {
  const playedTier = Math.max(DEFAULT_DIFFICULTY_TIER, Math.floor(runTier));
  const highestTierCleared = Math.max(save.account.highestTierCleared, playedTier);
  let highestUnlockedTier = save.account.highestUnlockedTier;
  let justUnlockedTier2 = false;
  if (playedTier === DEFAULT_DIFFICULTY_TIER && highestUnlockedTier < MAX_DIFFICULTY_TIER) {
    highestUnlockedTier = MAX_DIFFICULTY_TIER;
    justUnlockedTier2 = true;
  }
  return {
    save: {
      ...save,
      account: {
        ...save.account,
        highestTierCleared,
        highestUnlockedTier,
        selectedTier: clampSelectedTier(save.account.selectedTier, highestUnlockedTier),
      },
    },
    justUnlockedTier2,
  };
}
