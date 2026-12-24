import { describe, expect, it } from "vitest";
import {
  WEAPONS,
  addOverclockLevelsToProgress,
  computeSharedBonuses,
  deriveOverclockProgress,
  overclockNeonLabel,
  overclockVisualTier,
  overclockXpRequiredForLevel,
  weaponMasteryDamageBonus,
  weaponOverclockDamageBonus,
  weaponOverclockLevel,
} from "../src/data";
import {
  addOverclockLevelsToWeapons,
  applyMasteryXp,
  refreshLiveMasteryBonuses,
  weaponsAtMasteryCap,
} from "../src/engine/mastery";
import { applyUpgrade, createGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import {
  formatMasteryLine,
  formatOverclockLine,
  formatWeaponDisplayName,
  formatWeaponOverclockDamageBonus,
  gameOverMasteryLines,
  titleMasteryRows,
} from "../src/ui/masteryView";
import { SAVE_SCHEMA_VERSION, createDefaultSave } from "../src/save/schema";
import { applyRunMastery, loadSave, migrateSave, writeSave } from "../src/save/storage";
import type { StorageLike } from "../src/save/storage";
import type { LevelUpChoice } from "../src/data/types";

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

function pulseOf(game: GameState) {
  const weapon = game.weapons.find((entry) => entry.id === "pulse");
  expect(weapon).toBeDefined();
  if (!weapon) {
    throw new Error("Impulsion manquante");
  }
  return weapon;
}

function teslaOffer(): LevelUpChoice {
  return {
    id: "equip-teslaArc",
    kind: "weapon",
    name: "Arc Tesla",
    description: "",
    pieceKind: "weapon",
    pieceId: "teslaArc",
    rarity: "none",
    fromLevel: 0,
    toLevel: 1,
    effects: [],
  };
}

function cumulativeOverclockXp(targetLevel: number): number {
  let total = 0;
  for (let level = 0; level < targetLevel; level += 1) {
    total += overclockXpRequiredForLevel(level);
  }
  return total;
}

describe("courbe et dérivation d'Overclock", () => {
  it("suit floor(1000 * 1.15^k) sans plafond", () => {
    expect(overclockXpRequiredForLevel(0)).toBe(1000);
    expect(overclockXpRequiredForLevel(1)).toBe(1150);
    expect(overclockXpRequiredForLevel(2)).toBe(Math.floor(1000 * 1.15 ** 2));
    expect(overclockXpRequiredForLevel(9)).toBe(Math.floor(1000 * 1.15 ** 9));
    expect(overclockXpRequiredForLevel(10)).toBe(Math.floor(1000 * 1.15 ** 10));
  });

  it("dérive niveau et progression depuis l'XP cumulative, y compris les sauts multi-niveaux", () => {
    expect(deriveOverclockProgress(0)).toEqual({
      overclockLevel: 0,
      currentLevelXp: 0,
      nextLevelXp: 1000,
    });
    expect(deriveOverclockProgress(999)).toEqual({
      overclockLevel: 0,
      currentLevelXp: 999,
      nextLevelXp: 1000,
    });
    expect(deriveOverclockProgress(1000)).toEqual({
      overclockLevel: 1,
      currentLevelXp: 0,
      nextLevelXp: 1150,
    });

    const jumpXp = cumulativeOverclockXp(3) + 40;
    expect(deriveOverclockProgress(jumpXp)).toEqual({
      overclockLevel: 3,
      currentLevelXp: 40,
      nextLevelXp: overclockXpRequiredForLevel(3),
    });
    expect(deriveOverclockProgress(jumpXp)).toEqual(deriveOverclockProgress(jumpXp));
  });

  it("verse le surplus du niveau 99 vers 100 puis l'Overclock", () => {
    const firstOc = overclockXpRequiredForLevel(0);
    const secondOc = overclockXpRequiredForLevel(1);
    const almost = {
      xp: 0,
      level: 99,
      overclockXp: 0,
    };
    const result = applyMasteryXp(almost, 78_803 + firstOc + secondOc + 25);
    expect(result.progress.level).toBe(100);
    expect(result.progress.xp).toBe(0);
    expect(result.levelsGained).toBe(1);
    expect(deriveOverclockProgress(result.progress.overclockXp)).toEqual({
      overclockLevel: 2,
      currentLevelXp: 25,
      nextLevelXp: overclockXpRequiredForLevel(2),
    });
  });
});

describe("bonus de dégâts d'Overclock", () => {
  it("vaut +1 % par niveau et s'empile avec la maîtrise et les bonus partagés", () => {
    expect(weaponOverclockDamageBonus(0)).toBe(0);
    expect(weaponOverclockDamageBonus(1)).toBeCloseTo(0.01);
    expect(weaponOverclockDamageBonus(10)).toBeCloseTo(0.1);
    expect(formatWeaponOverclockDamageBonus(10)).toBe("+10 % OC");

    const pulseDef = WEAPONS.pulse;
    expect(pulseDef).toBeDefined();
    if (!pulseDef) {
      return;
    }

    const overclockXp = cumulativeOverclockXp(10);
    const game = createGame({
      seed: 31,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 100, overclockXp },
        teslaArc: { xp: 0, level: 100, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    const bonuses = computeSharedBonuses(game.weaponMastery);
    expect(pulseOf(game).damage).toBeCloseTo(
      pulseDef.damage *
        (1 + bonuses.weaponDamage) *
        (1 + weaponMasteryDamageBonus(100)) *
        (1 + weaponOverclockDamageBonus(10)),
    );
    expect(pulseOf(game).overclockTier).toBe(1);

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [teslaOffer()];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);
    const tesla = game.weapons.find((weapon) => weapon.id === "teslaArc");
    const teslaDef = WEAPONS.teslaArc;
    expect(tesla).toBeDefined();
    expect(teslaDef).toBeDefined();
    if (!tesla || !teslaDef) {
      return;
    }
    expect(tesla.damage).toBeCloseTo(
      teslaDef.damage *
        (1 + bonuses.weaponDamage) *
        (1 + weaponMasteryDamageBonus(100)) *
        (1 + weaponOverclockDamageBonus(0)),
    );
  });
});

describe("paliers visuels néon d'Overclock", () => {
  it("attribue le palier aux caps ronds OC 0, 9, 10, 24, 25, 49, 50 et 100", () => {
    expect(overclockVisualTier(0)).toBe(0);
    expect(overclockVisualTier(9)).toBe(0);
    expect(overclockVisualTier(10)).toBe(1);
    expect(overclockVisualTier(24)).toBe(1);
    expect(overclockVisualTier(25)).toBe(2);
    expect(overclockVisualTier(49)).toBe(2);
    expect(overclockVisualTier(50)).toBe(3);
    expect(overclockVisualTier(100)).toBe(3);
    expect(overclockNeonLabel(0)).toBeNull();
    expect(overclockNeonLabel(1)).toBe("Néon I");
    expect(overclockNeonLabel(2)).toBe("Néon II");
    expect(overclockNeonLabel(3)).toBe("Néon III");
  });
});

describe("sauvegarde et UI d'Overclock", () => {
  it("reste compatible avec SaveDataV1 et relit l'XP cumulative", () => {
    const overclockXp = cumulativeOverclockXp(4) + 17;
    const save = applyRunMastery(createDefaultSave(), {
      pulse: { xp: 0, level: 100, overclockXp },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    });
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(save.weapons.pulse).toEqual({ xp: 0, level: 100, overclockXp });
    expect(weaponOverclockLevel(save.weapons.pulse ?? { xp: 0, level: 1, overclockXp: 0 })).toBe(4);

    const storage = memoryStorage();
    writeSave(save, storage);
    const loaded = loadSave(storage);
    expect(loaded.weapons.pulse).toEqual({ xp: 0, level: 100, overclockXp });
    expect(deriveOverclockProgress(loaded.weapons.pulse?.overclockXp ?? 0).overclockLevel).toBe(4);

    const legacy = migrateSave({
      schemaVersion: 1,
      weapons: { pulse: { xp: 0, level: 100, overclockXp: 3 } },
    });
    expect(legacy.weapons.pulse).toEqual({ xp: 0, level: 100, overclockXp: 3 });
    expect(deriveOverclockProgress(3).overclockLevel).toBe(0);
  });

  it("affiche l'Overclock sur le titre, et le gain OC en fin de run", () => {
    const overclockXp = cumulativeOverclockXp(10) + 12;
    const rows = titleMasteryRows({
      pulse: { xp: 0, level: 100, overclockXp },
      teslaArc: { xp: 0, level: 40, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    });
    const pulseRow = rows.find((row) => row.id === "pulse");
    expect(pulseRow?.name).toBe("Impulsion OC 10");
    expect(pulseRow?.line).toBe("Nv 100 · OC 10");
    expect(pulseRow?.overclockBonus).toBe("+10 % OC");
    expect(pulseRow?.overclockLine).toContain("Néon I");
    expect(formatMasteryLine({ xp: 0, level: 100, overclockXp })).toBe("Nv 100 · OC 10");
    expect(formatWeaponDisplayName("Impulsion", { xp: 0, level: 100, overclockXp })).toBe(
      "Impulsion OC 10",
    );
    expect(formatWeaponDisplayName("Impulsion", { xp: 0, level: 100, overclockXp: 0 })).toBe(
      "Impulsion",
    );
    expect(formatOverclockLine({ xp: 0, level: 40, overclockXp: 0 })).toBeNull();

    const game = createGame({
      seed: 32,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 100, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    game.weaponMastery.pulse = { xp: 0, level: 100, overclockXp: cumulativeOverclockXp(2) };
    game.overclockXpGained.pulse = cumulativeOverclockXp(2);
    const lines = gameOverMasteryLines(game);
    expect(lines[0]).toContain("Impulsion OC 2");
    expect(lines[0]).toContain("XP Overclock");
    expect(lines[0]).toContain("OC 0 → 2");
  });
});

describe("outils dev de maîtrise et d'Overclock", () => {
  it("passe les armes au niveau 100 puis ajoute des niveaux d'Overclock", () => {
    const capped = weaponsAtMasteryCap({
      pulse: { xp: 12, level: 8, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 4, level: 3, overclockXp: 0 },
    });
    expect(capped.pulse).toEqual({ xp: 0, level: 100, overclockXp: 0 });
    expect(capped.teslaArc?.level).toBe(100);
    expect(capped.orbitalDrones?.level).toBe(100);

    const plusOne = addOverclockLevelsToWeapons(capped, 1);
    expect(deriveOverclockProgress(plusOne.pulse?.overclockXp ?? 0).overclockLevel).toBe(1);
    const plusTen = addOverclockLevelsToWeapons(capped, 10);
    expect(deriveOverclockProgress(plusTen.pulse?.overclockXp ?? 0).overclockLevel).toBe(10);
    expect(addOverclockLevelsToProgress({ xp: 0, level: 100, overclockXp: 0 }, 10).overclockXp).toBe(
      cumulativeOverclockXp(10),
    );
  });

  it("rafraîchit immédiatement les dégâts et le palier visuel des armes équipées", () => {
    const game = createGame({ seed: 33, autoSpawn: false });
    const before = pulseOf(game).damage;
    const next = addOverclockLevelsToWeapons(game.weaponMastery, 10);
    refreshLiveMasteryBonuses(game, next);
    expect(pulseOf(game).overclockTier).toBe(1);
    expect(pulseOf(game).damage).toBeGreaterThan(before);
    expect(game.weaponMastery.pulse?.level).toBe(100);
    expect(deriveOverclockProgress(game.weaponMastery.pulse?.overclockXp ?? 0).overclockLevel).toBe(10);
  });
});
