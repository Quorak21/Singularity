import { describe, expect, it } from "vitest";
import { SAVE_SCHEMA_VERSION, SAVE_STORAGE_KEY, createDefaultSave } from "../src/save/schema";
import {
  applyRunResult,
  loadSave,
  migrateSave,
  parseSaveJson,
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
  it("crée une save v1 avec la structure meta prête", () => {
    const save = createDefaultSave();
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(save.stats).toEqual({ runs: 0, kills: 0, bestTimeMs: 0 });
    expect(save.weapons.pulse).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.weapons.teslaArc).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.weapons.orbitalDrones).toEqual({ xp: 0, level: 1, overclockXp: 0 });
    expect(save.chassis.prototype).toEqual({ xp: 0, level: 1 });
    expect(save.account.highestTierCleared).toBe(0);
  });

  it("écrit et relit une sauvegarde", () => {
    const storage = memoryStorage();
    const save = applyRunResult(createDefaultSave(), { kills: 12, timeMs: 45_000 });
    writeSave(save, storage);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toContain('"schemaVersion":1');
    expect(loadSave(storage)).toEqual(save);
  });

  it("retombe sur le défaut si le JSON est corrompu", () => {
    expect(parseSaveJson("{nope")).toEqual(createDefaultSave());
    expect(parseSaveJson(null)).toEqual(createDefaultSave());
    expect(loadSave(memoryStorage({ [SAVE_STORAGE_KEY]: "[]" }))).toEqual(createDefaultSave());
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

  it("migre une save sans schemaVersion vers la v1", () => {
    const migrated = migrateSave({
      stats: { runs: 2, kills: 4, bestTimeMs: 1200 },
    });
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.stats.bestTimeMs).toBe(1200);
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
});
