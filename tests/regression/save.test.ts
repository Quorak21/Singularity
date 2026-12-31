import { describe, expect, it } from "vitest";
import { ENEMIES, masteryXpRequiredForLevel } from "../../src/data";
import { migrateSave } from "../../src/save/storage";

describe("sauvegarde durcie", () => {
  it("durcit la sauvegarde : IDs connus, XP plafonnée, palier borné", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      stats: { runs: 1e20, kills: 4, bestTimeMs: 1200 },
      weapons: {
        pulse: { xp: 1e15, level: 1, overclockXp: 0 },
        junkWeapon: { xp: 9, level: 9, overclockXp: 9 },
        constructor: { xp: 3, level: 3, overclockXp: 0 },
      },
      chassis: {
        prototype: { xp: 1e15, level: 1 },
        unknownChassis: { xp: 8, level: 8 },
      },
      account: { highestUnlockedTier: 999, selectedTier: 2 },
    });
    expect(loaded.stats.runs).toBe(Number.MAX_SAFE_INTEGER);
    expect(loaded.weapons.pulse).toEqual({
      xp: masteryXpRequiredForLevel(1) - 1,
      level: 1,
      overclockXp: 0,
    });
    expect(loaded.weapons.junkWeapon).toBeUndefined();
    expect(Object.hasOwn(loaded.weapons, "constructor")).toBe(false);
    expect(Object.hasOwn(loaded.weapons, "junkWeapon")).toBe(false);
    expect(loaded.chassis.prototype?.xp).toBe(masteryXpRequiredForLevel(1) - 1);
    expect(loaded.chassis.unknownChassis).toBeUndefined();
    expect(loaded.account.highestUnlockedTier).toBe(2);
    expect(loaded.account.selectedTier).toBe(2);
    expect(Object.getPrototypeOf(loaded.weapons)).toBe(Object.prototype);
    expect(ENEMIES.sniper?.laser?.beamDamage).toBeGreaterThan(0);
  });
});
