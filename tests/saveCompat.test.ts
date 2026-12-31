import { describe, expect, it, vi } from "vitest";
import { SAVE_BACKUP_KEY, SAVE_STORAGE_KEY } from "../src/save/schema";
import {
  SAVE_UNREADABLE_WARNING,
  inspectSaveText,
  loadSave,
  migrateSave,
  writeSave,
} from "../src/save/storage";
import type { StorageLike } from "../src/save/storage";

function memoryStorage(initial?: Record<string, string>): StorageLike & {
  snapshot: () => Record<string, string>;
} {
  const data = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
    snapshot(): Record<string, string> {
      return Object.fromEntries(data.entries());
    },
  };
}

const SAVES = {
  v001: {
    schemaVersion: 1,
    stats: { runs: 4, kills: 80, bestTimeMs: 45_000 },
    weapons: { pulse: { xp: 0, level: 1, overclockXp: 0 } },
    chassis: { prototype: { xp: 0, level: 1 } },
    account: { highestTierCleared: 0, sharedBonuses: {} },
  },
  v010: {
    schemaVersion: 1,
    stats: { runs: 9, kills: 210, bestTimeMs: 180_000 },
    weapons: {
      pulse: { xp: 0, level: 1, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    },
    chassis: { prototype: { xp: 0, level: 1 } },
    account: { highestTierCleared: 0, sharedBonuses: {} },
  },
  v011: {
    schemaVersion: 1,
    stats: { runs: 12, kills: 640, bestTimeMs: 420_000 },
    weapons: {
      pulse: { xp: 22, level: 18, overclockXp: 0 },
      teslaArc: { xp: 9, level: 7, overclockXp: 0 },
      orbitalDrones: { xp: 4, level: 3, overclockXp: 0 },
    },
    chassis: { prototype: { xp: 0, level: 1 } },
    account: { highestTierCleared: 0, sharedBonuses: { weaponDamage: 0.03 } },
  },
  v013: {
    schemaVersion: 1,
    stats: { runs: 18, kills: 1500, bestTimeMs: 700_000 },
    weapons: {
      pulse: { xp: 30, level: 24, overclockXp: 40 },
      teslaArc: { xp: 11, level: 12, overclockXp: 0 },
      orbitalDrones: { xp: 6, level: 5, overclockXp: 0 },
    },
    chassis: {
      prototype: { xp: 14, level: 11 },
      volt: { xp: 8, level: 6 },
    },
    account: { highestTierCleared: 0, sharedBonuses: {} },
  },
  v014: {
    schemaVersion: 1,
    stats: { runs: 25, kills: 3200, bestTimeMs: 900_000 },
    weapons: {
      pulse: { xp: 18, level: 31, overclockXp: 80 },
      teslaArc: { xp: 7, level: 16, overclockXp: 10 },
      orbitalDrones: { xp: 3, level: 9, overclockXp: 0 },
    },
    chassis: {
      prototype: { xp: 20, level: 15 },
      volt: { xp: 12, level: 10 },
      bastion: { xp: 5, level: 4 },
    },
    account: { highestTierCleared: 0, sharedBonuses: {} },
  },
  v025: {
    schemaVersion: 1,
    stats: { runs: 33, kills: 5100, bestTimeMs: 1_200_000 },
    weapons: {
      pulse: { xp: 16, level: 40, overclockXp: 120 },
      teslaArc: { xp: 9, level: 22, overclockXp: 15 },
      orbitalDrones: { xp: 2, level: 14, overclockXp: 0 },
    },
    chassis: {
      prototype: { xp: 11, level: 21 },
      volt: { xp: 6, level: 13 },
      bastion: { xp: 4, level: 8 },
    },
    account: {
      highestTierCleared: 1,
      highestUnlockedTier: 2,
      selectedTier: 2,
      sharedBonuses: {},
    },
  },
  v029: {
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
  },
} as const;

describe("compatibilité des sauvegardes historiques", () => {
  it("charge une save Slice 0 / v0.0.1 avec pulse et prototype", () => {
    const loaded = migrateSave(SAVES.v001);
    expect(loaded.stats).toEqual(SAVES.v001.stats);
    expect(loaded.weapons.pulse).toEqual(SAVES.v001.weapons.pulse);
    expect(loaded.chassis.prototype).toEqual(SAVES.v001.chassis.prototype);
    expect(loaded.weapons.teslaArc?.level).toBe(1);
    expect(loaded.chassis.volt?.level).toBe(1);
  });

  it("charge une save v0.0.10 avec les 3 armes", () => {
    const loaded = migrateSave(SAVES.v010);
    expect(loaded.stats.runs).toBe(9);
    expect(loaded.weapons.orbitalDrones).toEqual(SAVES.v010.weapons.orbitalDrones);
    expect(loaded.chassis.prototype?.level).toBe(1);
  });

  it("conserve la maîtrise d'armes d'une save v0.0.11", () => {
    const loaded = migrateSave(SAVES.v011);
    expect(loaded.weapons.pulse).toEqual(SAVES.v011.weapons.pulse);
    expect(loaded.weapons.teslaArc?.level).toBe(7);
    expect(loaded.stats.kills).toBe(640);
  });

  it("conserve Volt d'une save v0.0.13 et initialise Bastion", () => {
    const loaded = migrateSave(SAVES.v013);
    expect(loaded.chassis.prototype).toEqual(SAVES.v013.chassis.prototype);
    expect(loaded.chassis.volt).toEqual(SAVES.v013.chassis.volt);
    expect(loaded.chassis.bastion).toEqual({ xp: 0, level: 1 });
    expect(loaded.weapons.pulse?.overclockXp).toBe(40);
  });

  it("conserve les 3 exo-squelettes d'une save v0.0.14", () => {
    const loaded = migrateSave(SAVES.v014);
    expect(loaded.chassis.bastion).toEqual(SAVES.v014.chassis.bastion);
    expect(loaded.weapons.pulse?.level).toBe(31);
    expect(loaded.stats.bestTimeMs).toBe(900_000);
  });

  it("conserve paliers et maîtrise d'une save v0.0.25", () => {
    const loaded = migrateSave(SAVES.v025);
    expect(loaded.account.highestUnlockedTier).toBe(2);
    expect(loaded.account.selectedTier).toBe(2);
    expect(loaded.chassis.prototype?.level).toBe(21);
    expect(loaded.weapons.pulse?.overclockXp).toBe(120);
  });

  it("conserve la progression complète d'une save v0.0.29", () => {
    const loaded = migrateSave(SAVES.v029);
    expect(loaded.stats).toEqual(SAVES.v029.stats);
    expect(loaded.weapons.pulse).toEqual(SAVES.v029.weapons.pulse);
    expect(loaded.chassis.volt).toEqual(SAVES.v029.chassis.volt);
    expect(loaded.account.highestUnlockedTier).toBe(2);
    expect(loaded.account.selectedTier).toBe(2);
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.account.credits).toBe(0);
  });

  it("écrit une backup avant de persister une save migrée", () => {
    const raw = JSON.stringify(SAVES.v013);
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: raw });
    const loaded = loadSave(storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(raw);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBeNull();
    writeSave(loaded, storage);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBe(raw);
    expect(loadSave(storage).chassis.volt?.level).toBe(6);
    expect(loadSave(storage).weapons.pulse?.level).toBe(24);
  });

  it("n'écrase pas une save illisible et journalise l'avertissement", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: "{nope" });
    expect(inspectSaveText("{nope").status).toBe("unreadable");
    expect(loadSave(storage).stats.runs).toBe(0);
    expect(warn).toHaveBeenCalledWith(SAVE_UNREADABLE_WARNING);
    writeSave(migrateSave(SAVES.v029), storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe("{nope");
    warn.mockRestore();
  });
});
