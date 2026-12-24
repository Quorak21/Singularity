import { describe, expect, it } from "vitest";
import { xpRequiredForLevel } from "../src/data/xpTable";
import { applyRunXp } from "../src/engine/xp";

describe("XP et level-up de run", () => {
  it("augmente le palier d'XP à chaque niveau", () => {
    expect(xpRequiredForLevel(1)).toBe(8);
    expect(xpRequiredForLevel(2)).toBe(13);
    expect(xpRequiredForLevel(3)).toBeGreaterThan(xpRequiredForLevel(2));
  });

  it("n'augmente pas le niveau si l'XP est insuffisante", () => {
    const result = applyRunXp(1, 2, 3);
    expect(result).toEqual({ level: 1, xp: 5, xpToNext: 8, levelsGained: 0 });
  });

  it("passe un niveau et conserve le surplus", () => {
    const result = applyRunXp(1, 6, 5);
    expect(result.level).toBe(2);
    expect(result.xp).toBe(3);
    expect(result.levelsGained).toBe(1);
    expect(result.xpToNext).toBe(xpRequiredForLevel(2));
  });

  it("enchaîne plusieurs niveaux d'un seul gain", () => {
    const result = applyRunXp(1, 0, 8 + 13 + 2);
    expect(result.level).toBe(3);
    expect(result.xp).toBe(2);
    expect(result.levelsGained).toBe(2);
  });
});
