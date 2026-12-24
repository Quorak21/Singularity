import { describe, expect, it } from "vitest";
import {
  WEAPONS,
  computeSharedBonuses,
  masteryXpForEnemy,
  masteryXpRequiredForLevel,
  weaponMasteryDamageBonus,
} from "../src/data";
import { formatWeaponMasteryDamageBonus } from "../src/ui/masteryView";
import { applyMasteryXp } from "../src/engine/mastery";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import type { LevelUpChoice } from "../src/data/types";

function idle() {
  return { x: 0, y: 0 };
}

function pulseOf(game: GameState) {
  const weapon = game.weapons.find((entry) => entry.id === "pulse");
  expect(weapon).toBeDefined();
  if (!weapon) {
    throw new Error("Impulsion manquante");
  }
  return weapon;
}

function masteryAt(level: number, xp = 0, overclockXp = 0) {
  return { pulse: { xp, level, overclockXp }, teslaArc: { xp: 0, level: 1, overclockXp: 0 }, orbitalDrones: { xp: 0, level: 1, overclockXp: 0 } };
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

describe("XP de maîtrise d'armes", () => {
  it("suit floor(80 * L^1.5) et le cumul jusqu'au niveau 10", () => {
    expect(masteryXpRequiredForLevel(1)).toBe(80);
    expect(masteryXpRequiredForLevel(10)).toBe(2529);
    expect(masteryXpRequiredForLevel(50)).toBe(28_284);
    expect(masteryXpRequiredForLevel(99)).toBe(78_803);

    let total = 0;
    for (let level = 1; level < 10; level += 1) {
      total += masteryXpRequiredForLevel(level);
    }
    expect(total).toBe(8881);
  });

  it("enchaîne plusieurs niveaux d'un seul gain", () => {
    const first = masteryXpRequiredForLevel(1);
    const second = masteryXpRequiredForLevel(2);
    const result = applyMasteryXp({ xp: 0, level: 1, overclockXp: 4 }, first + second + 7);
    expect(result.progress).toEqual({ xp: 7, level: 3, overclockXp: 4 });
    expect(result.levelsGained).toBe(2);
  });

  it("atteint le niveau 100 et verse le surplus d'XP dans l'Overclock", () => {
    const almost = {
      xp: masteryXpRequiredForLevel(99) - 10,
      level: 99,
      overclockXp: 12,
    };
    const capped = applyMasteryXp(almost, 40);
    expect(capped.progress).toEqual({ xp: 0, level: 100, overclockXp: 42 });
    expect(capped.overclockXpGained).toBe(30);

    const already = applyMasteryXp({ xp: 0, level: 100, overclockXp: 12 }, 500);
    expect(already.progress).toEqual({ xp: 0, level: 100, overclockXp: 512 });
    expect(already.levelsGained).toBe(0);
    expect(already.overclockXpGained).toBe(500);
  });

  it("attribue l'XP de kill à toutes les armes équipées", () => {
    const game = createGame({ seed: 11, autoSpawn: false });
    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [teslaOffer()];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.kills).toBe(1);
    expect(game.weaponMastery.pulse?.xp).toBe(masteryXpForEnemy("scrapDrone"));
    expect(game.weaponMastery.teslaArc?.xp).toBe(masteryXpForEnemy("scrapDrone"));
    expect(game.weaponMastery.orbitalDrones?.xp).toBe(0);
    expect(game.masteryXpGained.pulse).toBe(8);
    expect(game.masteryXpGained.teslaArc).toBe(8);
  });
});

describe("bonus partagés de compte", () => {
  it("calcule les bonus aux niveaux 1, 9, 10, 20, 50 et 100", () => {
    expect(computeSharedBonuses(masteryAt(1))).toEqual({
      weaponDamage: 0,
      weaponRange: 0,
      attackSpeed: 0,
      runXp: 0,
      moveSpeed: 0,
      pickupRadius: 0,
      maxHp: 0,
      dashCooldownReduction: 0,
      damageReduction: 0,
      hpRegenPerSec: 0,
      nanorepairHeal: 0,
    });
    expect(computeSharedBonuses(masteryAt(9)).weaponDamage).toBe(0);
    expect(computeSharedBonuses(masteryAt(10)).weaponDamage).toBeCloseTo(0.03);
    expect(computeSharedBonuses(masteryAt(20))).toMatchObject({
      weaponDamage: 0.03,
      weaponRange: 0.03,
    });
    expect(computeSharedBonuses(masteryAt(50))).toMatchObject({
      weaponDamage: 0.09,
      weaponRange: 0.06,
    });
    expect(computeSharedBonuses(masteryAt(100))).toMatchObject({
      weaponDamage: 0.15,
      weaponRange: 0.15,
    });

    const tesla50 = {
      pulse: { xp: 0, level: 1, overclockXp: 0 },
      teslaArc: { xp: 0, level: 50, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    };
    expect(computeSharedBonuses(tesla50)).toMatchObject({
      attackSpeed: 0.06,
      runXp: 0.06,
    });

    const drones100 = {
      pulse: { xp: 0, level: 1, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 100, overclockXp: 0 },
    };
    expect(computeSharedBonuses(drones100)).toMatchObject({
      moveSpeed: 0.1,
      pickupRadius: 20,
    });
  });

  it("applique les bonus à l'exo-squelette, aux armes et synchronise la durée de vie d'Impulsion", () => {
    const pulseDef = WEAPONS.pulse;
    expect(pulseDef).toBeDefined();
    if (!pulseDef) {
      return;
    }

    const game = createGame({
      seed: 12,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 20, overclockXp: 0 },
        teslaArc: { xp: 0, level: 10, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 20, overclockXp: 0 },
      },
    });

    expect(game.player.maxHp).toBe(100);
    expect(game.player.pickupRadius).toBe(29);
    expect(game.runXpFactor).toBe(1);

    const pulse = pulseOf(game);
    expect(pulse.damage).toBeCloseTo(pulseDef.damage * 1.03 * (1 + weaponMasteryDamageBonus(20)));
    expect(pulse.range).toBeCloseTo(pulseDef.range * 1.03);
    expect(pulse.fireRate).toBeCloseTo(pulseDef.fireRate * 1.02);
    expect(pulse.projectileLifetime).toBeGreaterThanOrEqual((pulse.range + 32) / pulse.projectileSpeed);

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
    expect(tesla.damage).toBeCloseTo(teslaDef.damage * 1.03 * (1 + weaponMasteryDamageBonus(10)));
    expect(tesla.range).toBeCloseTo(teslaDef.range * 1.03);
    expect(tesla.bounceRange).toBeCloseTo(teslaDef.bounceRange * 1.03);
    expect(tesla.fireRate).toBeCloseTo(teslaDef.fireRate * 1.02);
  });

  it("augmente la vitesse de déplacement et le rayon d'orbite selon les paliers", () => {
    const game = createGame({
      seed: 13,
      autoSpawn: false,
      weaponId: "orbitalDrones",
      weaponMastery: {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 20, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 10, overclockXp: 0 },
      },
    });
    const drones = game.weapons[0];
    const def = WEAPONS.orbitalDrones;
    expect(drones).toBeDefined();
    expect(def).toBeDefined();
    if (!drones || !def) {
      return;
    }
    expect(game.player.maxHp).toBe(100);
    expect(game.player.hp).toBe(100);
    expect(game.player.moveSpeed).toBeCloseTo(210 * 1.02);
    expect(game.runXpFactor).toBeCloseTo(1.03);
    expect(drones.damage).toBeCloseTo(def.damage * (1 + weaponMasteryDamageBonus(10)));
    expect(drones.orbitRadius).toBeCloseTo(def.orbitRadius);
    expect(drones.range).toBeCloseTo(drones.orbitRadius);
    expect(drones.rotationSpeed).toBeCloseTo(def.rotationSpeed * 1.02);
  });
});

describe("bonus de dégâts de maîtrise d'arme", () => {
  it("vaut +0 % au niveau 1, +7 % au niveau 15, +49 % au niveau 99 et +50 % au niveau 100", () => {
    expect(weaponMasteryDamageBonus(1)).toBe(0);
    expect(weaponMasteryDamageBonus(15)).toBeCloseTo(0.07);
    expect(weaponMasteryDamageBonus(99)).toBeCloseTo(0.49);
    expect(weaponMasteryDamageBonus(100)).toBe(0.5);
    expect(formatWeaponMasteryDamageBonus(15)).toBe("+7 % dégâts arme");
    expect(formatWeaponMasteryDamageBonus(100)).toBe("+50 % dégâts arme");
  });

  it("applique le bonus propre de chaque arme, combiné au bonus partagé", () => {
    const pulseDef = WEAPONS.pulse;
    const teslaDef = WEAPONS.teslaArc;
    expect(pulseDef).toBeDefined();
    expect(teslaDef).toBeDefined();
    if (!pulseDef || !teslaDef) {
      return;
    }

    const game = createGame({
      seed: 14,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 15, overclockXp: 0 },
        teslaArc: { xp: 0, level: 15, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    expect(pulseOf(game).damage).toBeCloseTo(pulseDef.damage * 1.03 * 1.07);

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [teslaOffer()];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);
    const tesla = game.weapons.find((weapon) => weapon.id === "teslaArc");
    expect(tesla).toBeDefined();
    if (!tesla) {
      return;
    }
    expect(tesla.damage).toBeCloseTo(teslaDef.damage * 1.03 * 1.07);
  });
});
