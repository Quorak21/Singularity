import { describe, expect, it } from "vitest";
import {
  SAVE_BACKUP_KEY,
  SAVE_SCHEMA_VERSION,
  SAVE_SCHEMA_VERSION_V1,
  SAVE_STORAGE_KEY,
  createDefaultSave,
} from "../src/save/schema";
import { inspectSaveText, loadSave, migrateSave, writeSave } from "../src/save/storage";
import type { StorageLike } from "../src/save/storage";

function memoryStorage(initial?: Record<string, string>): StorageLike {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

const SAVE_V1 = {
  schemaVersion: 1,
  stats: { runs: 42, kills: 9001, bestTimeMs: 1_200_000 },
  weapons: {
    pulse: { xp: 40, level: 27, overclockXp: 12 },
    teslaArc: { xp: 10, level: 8, overclockXp: 0 },
    orbitalDrones: { xp: 5, level: 4, overclockXp: 0 },
  },
  chassis: {
    prototype: { xp: 20, level: 15 },
    volt: { xp: 8, level: 6 },
    bastion: { xp: 3, level: 3 },
  },
  account: {
    highestTierCleared: 1,
    highestUnlockedTier: 2,
    selectedTier: 2,
    sharedBonuses: {},
  },
};

describe("migration des Crédits", () => {
  it("crée une save v2 avec solde et flags vides", () => {
    const save = createDefaultSave();
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(save.schemaVersion).toBe(2);
    expect(save.account.credits).toBe(0);
    expect(save.account.bossFirstKillCredits).toEqual({ miniBossTiers: [], bigBossTiers: [] });
  });

  it("migre une save v1 actuelle : Crédits à 0, rien d'autre perdu", () => {
    const loaded = migrateSave(SAVE_V1);
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.stats).toEqual(SAVE_V1.stats);
    expect(loaded.weapons.pulse).toEqual(SAVE_V1.weapons.pulse);
    expect(loaded.weapons.teslaArc).toEqual(SAVE_V1.weapons.teslaArc);
    expect(loaded.chassis.volt).toEqual(SAVE_V1.chassis.volt);
    expect(loaded.chassis.bastion).toEqual(SAVE_V1.chassis.bastion);
    expect(loaded.account.highestUnlockedTier).toBe(2);
    expect(loaded.account.selectedTier).toBe(2);
    expect(loaded.account.highestTierCleared).toBe(1);
    expect(loaded.account.credits).toBe(0);
    expect(loaded.account.bossFirstKillCredits).toEqual({ miniBossTiers: [], bigBossTiers: [] });
  });

  it("conserve singularity.save et la backup lors de la migration", () => {
    const raw = JSON.stringify(SAVE_V1);
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: raw });
    const loaded = loadSave(storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(raw);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBeNull();
    expect(loaded.account.credits).toBe(0);
    expect(inspectSaveText(raw).status).toBe("ok");
    writeSave(loaded, storage);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBe(raw);
    expect(loadSave(storage).schemaVersion).toBe(2);
    expect(loadSave(storage).stats.kills).toBe(9001);
    expect(SAVE_SCHEMA_VERSION_V1).toBe(1);
  });

  it("relit une save v2 avec solde et premiers kills", () => {
    const loaded = migrateSave({
      schemaVersion: 2,
      stats: { runs: 3, kills: 10, bestTimeMs: 4000 },
      account: {
        credits: 7,
        bossFirstKillCredits: { miniBossTiers: [1, 1, 9], bigBossTiers: [2] },
      },
    });
    expect(loaded.account.credits).toBe(7);
    expect(loaded.account.bossFirstKillCredits.miniBossTiers).toEqual([1]);
    expect(loaded.account.bossFirstKillCredits.bigBossTiers).toEqual([2]);
    expect(loaded.stats.runs).toBe(3);
  });

  it("normalise des champs Crédits v2 corrompus sans perdre le reste", () => {
    const loaded = migrateSave({
      schemaVersion: 2,
      stats: { runs: 5, kills: 20, bestTimeMs: 8000 },
      weapons: { pulse: { xp: 4, level: 3, overclockXp: 0 } },
      account: {
        credits: -12.8,
        bossFirstKillCredits: { miniBossTiers: "nope", bigBossTiers: [2, 2, 99, "x"] },
        highestUnlockedTier: 2,
        selectedTier: 2,
      },
    });
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.stats.runs).toBe(5);
    expect(loaded.weapons.pulse?.level).toBe(3);
    expect(loaded.account.credits).toBe(0);
    expect(loaded.account.bossFirstKillCredits.miniBossTiers).toEqual([]);
    expect(loaded.account.bossFirstKillCredits.bigBossTiers).toEqual([2]);
    expect(loaded.account.selectedTier).toBe(2);

    const nonFinite = migrateSave({
      schemaVersion: 2,
      stats: { runs: 1, kills: 1, bestTimeMs: 1000 },
      account: { credits: Number.NaN, bossFirstKillCredits: null },
    });
    expect(nonFinite.account.credits).toBe(0);
    expect(nonFinite.account.bossFirstKillCredits).toEqual({ miniBossTiers: [], bigBossTiers: [] });
    expect(nonFinite.stats.runs).toBe(1);
  });

  it("ignore une save de version future", () => {
    const future = migrateSave({
      schemaVersion: 99,
      stats: { runs: 50, kills: 9, bestTimeMs: 1000 },
      account: { credits: 44, bossFirstKillCredits: { miniBossTiers: [1], bigBossTiers: [1] } },
    });
    expect(future).toEqual(createDefaultSave());
    expect(future.account.credits).toBe(0);
  });
});

