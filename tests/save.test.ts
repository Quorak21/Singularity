import { describe, expect, it } from "vitest";
import {
  SAVE_BACKUP_KEY,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  createDefaultSave,
} from "../src/save/schema";
import {
  applyRunMastery,
  applyRunResult,
  loadSave,
  migrateSave,
  parseSaveJson,
  resetSave,
  writeSave,
} from "../src/save/storage";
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

describe("sauvegarde JSON versionnée", () => {
  it("crée une save v2 avec la structure meta prête", () => {
    const save = createDefaultSave();
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(save.account.credits).toBe(0);
    expect(save.stats).toEqual({ runs: 0, kills: 0, bestTimeMs: 0 });
    expect(save.weapons.pulse).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.weapons.teslaArc).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.weapons.orbitalDrones).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.chassis.prototype).toEqual({ xp: 0, level: 1 });
    expect(save.chassis.volt).toEqual({ xp: 0, level: 1 });
    expect(save.chassis.bastion).toEqual({ xp: 0, level: 1 });
    expect(save.account.highestTierCleared).toBe(0);
    expect(save.account.highestUnlockedTier).toBe(1);
    expect(save.account.selectedTier).toBe(1);
    expect(save.account.sharedBonuses.weaponDamage).toBe(0);
  });

  it("écrit et relit une sauvegarde", () => {
    const storage = memoryStorage();
    const save = applyRunResult(createDefaultSave(), { kills: 12, timeMs: 45_000 });
    writeSave(save, storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toContain('"schemaVersion":2');
    expect(loadSave(storage)).toEqual(save);
  });

  it("retombe sur le défaut si le JSON est corrompu", () => {
    expect(parseSaveJson("{nope")).toEqual(createDefaultSave());
    expect(parseSaveJson(null)).toEqual(createDefaultSave());
    expect(loadSave(memoryStorage({ [SAVE_STORAGE_KEY]: "[]" }))).toEqual(createDefaultSave());
  });

  it("ne remplace jamais une sauvegarde illisible", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: "{nope" });
    expect(loadSave(storage)).toEqual(createDefaultSave());
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe("{nope");
    writeSave(createDefaultSave(), storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe("{nope");
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBeNull();
  });

  it("normalise une v1 partielle et ignore une version future", () => {
    const partial = migrateSave({
      schemaVersion: 1,
      stats: { runs: 3, kills: 9 },
    });
    expect(partial.stats.runs).toBe(3);
    expect(partial.stats.kills).toBe(9);
    expect(partial.stats.bestTimeMs).toBe(0);
    expect(partial.weapons.pulse?.overclockXp).toBe(0);

    const future = migrateSave({ schemaVersion: 99, stats: { runs: 50 } });
    expect(future).toEqual(createDefaultSave());
  });

  it("accepte schemaVersion \"1\" sans écraser la sauvegarde", () => {
    const migrated = migrateSave({
      schemaVersion: "1",
      stats: { runs: 4, kills: 11, bestTimeMs: 1500 },
    });
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.stats.runs).toBe(4);
    expect(migrated.stats.kills).toBe(11);
    expect(migrated.account.credits).toBe(0);
  });

  it("migre une save sans schemaVersion vers la v2", () => {
    const migrated = migrateSave({
      stats: { runs: 2, kills: 4, bestTimeMs: 1200 },
    });
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.stats.bestTimeMs).toBe(1200);
    expect(migrated.account.credits).toBe(0);
  });

  it("n'interrompt pas la run si l'écriture locale échoue", () => {
    const storage: StorageLike = {
      getItem(): string | null {
        return null;
      },
      setItem(): void {
        throw new Error("quota");
      },
    };
    expect(() => writeSave(createDefaultSave(), storage)).not.toThrow();
  });

  it("cumule runs, kills et meilleur temps", () => {
    const first = applyRunResult(createDefaultSave(), { kills: 5, timeMs: 10_000 });
    const second = applyRunResult(first, { kills: 7, timeMs: 8000 });
    expect(second.stats).toEqual({ runs: 2, kills: 12, bestTimeMs: 10_000 });
  });

  it("n'écrit jamais les Scraps de run dans SaveDataV1", () => {
    const save = applyRunResult(createDefaultSave(), { kills: 3, timeMs: 4000 });
    expect("scraps" in save).toBe(false);
    expect("scraps" in save.stats).toBe(false);
    expect(JSON.stringify(save)).not.toContain("scraps");
    expect("chestsOpened" in save).toBe(false);
    expect("runObjects" in save).toBe(false);
  });

  it("persiste la maîtrise d'armes et recalcule les bonus partagés", () => {
    const next = applyRunMastery(createDefaultSave(), {
      pulse: { xp: 12, level: 10, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    });
    expect(next.weapons.pulse).toEqual({ xp: 12, level: 10, overclockXp: 0 });
    expect(next.account.sharedBonuses.weaponDamage).toBeCloseTo(0.03);

    const storage = memoryStorage();
    writeSave(next, storage);
    expect(loadSave(storage).weapons.pulse?.level).toBe(10);
    expect(loadSave(storage).account.sharedBonuses.weaponDamage).toBeCloseTo(0.03);
  });

  it("écrit le bonus de vitesse des Drones Orbitaux dans sharedBonuses", () => {
    const next = applyRunMastery(createDefaultSave(), {
      pulse: { xp: 0, level: 1, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 100, overclockXp: 0 },
    });
    expect(next.account.sharedBonuses.moveSpeed).toBeCloseTo(0.1);
    expect(next.account.sharedBonuses.pickupRadius).toBe(20);
  });

  it("plafonne une maîtrise au-delà de 100 à la lecture", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      weapons: { pulse: { xp: 40, level: 140, overclockXp: 3 } },
    });
    expect(loaded.weapons.pulse).toEqual({ xp: 0, level: 100, overclockXp: 3 });
  });

  it("conserve l'XP cumulative d'Overclock d'une save v1 existante", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      weapons: { pulse: { xp: 0, level: 100, overclockXp: 2500 } },
    });
    expect(loaded.weapons.pulse).toEqual({ xp: 0, level: 100, overclockXp: 2500 });
  });

  it("initialise chassis.volt si la save ne contient que prototype", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      chassis: { prototype: { xp: 40, level: 7 } },
    });
    expect(loaded.chassis.prototype).toEqual({ xp: 40, level: 7 });
    expect(loaded.chassis.volt).toEqual({ xp: 0, level: 1 });
    expect(loaded.chassis.bastion).toEqual({ xp: 0, level: 1 });
  });

  it("initialise chassis.bastion si la save ne contient que prototype et volt", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      chassis: {
        prototype: { xp: 40, level: 7 },
        volt: { xp: 12, level: 4 },
      },
    });
    expect(loaded.chassis.prototype).toEqual({ xp: 40, level: 7 });
    expect(loaded.chassis.volt).toEqual({ xp: 12, level: 4 });
    expect(loaded.chassis.bastion).toEqual({ xp: 0, level: 1 });
  });

  it("plafonne la maîtrise d'exo-squelette au niveau 100", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      chassis: {
        prototype: { xp: 90, level: 140 },
        volt: { xp: 12, level: 100 },
        bastion: { xp: 8, level: 140 },
      },
    });
    expect(loaded.chassis.prototype).toEqual({ xp: 0, level: 100 });
    expect(loaded.chassis.volt).toEqual({ xp: 0, level: 100 });
    expect(loaded.chassis.bastion).toEqual({ xp: 0, level: 100 });
  });

  it("sauvegarde l'ancienne chaîne avant un reset explicite", () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      stats: { runs: 5, kills: 50, bestTimeMs: 8000 },
    });
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: raw });
    resetSave(storage);
    expect(storage.getItem(SAVE_BACKUP_KEY)).toBe(raw);
    expect(loadSave(storage).stats.runs).toBe(0);
  });

  it("n'interrompt pas le reset si l'écriture locale échoue", () => {
    const storage: StorageLike = {
      getItem(): string | null {
        throw new Error("blocked");
      },
      setItem(): void {
        throw new Error("quota");
      },
    };
    expect(() => loadSave(storage)).not.toThrow();
    expect(loadSave(storage)).toEqual(createDefaultSave());
    expect(() => resetSave(storage)).not.toThrow();
    expect(resetSave(storage)).toEqual(createDefaultSave());
  });
});
