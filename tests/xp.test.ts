import { describe, expect, it } from "vitest";
import { CHASSIS, DEFAULT_CHASSIS_ID, GEM_MAGNET_FACTOR, GEM_RADIUS, MAX_GEMS } from "../src/data";
import { xpRequiredForLevel } from "../src/data/xpTable";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, stepGame } from "../src/engine/simulation";
import { applyRunXp } from "../src/engine/xp";

describe("XP et level-up de run", () => {
  it("suit la courbe quadratique calibrée sur 20 min", () => {
    expect(xpRequiredForLevel(1)).toBe(10);
    expect(xpRequiredForLevel(5)).toBe(70);
    expect(xpRequiredForLevel(10)).toBe(227);
    expect(xpRequiredForLevel(20)).toBe(811);
    expect(xpRequiredForLevel(2)).toBeGreaterThan(xpRequiredForLevel(1));
    expect(xpRequiredForLevel(3)).toBeGreaterThan(xpRequiredForLevel(2));
  });

  it("n'augmente pas le niveau si l'XP est insuffisante", () => {
    const result = applyRunXp(1, 2, 3);
    expect(result).toEqual({ level: 1, xp: 5, xpToNext: 10, levelsGained: 0 });
  });

  it("passe un niveau et conserve le surplus", () => {
    const result = applyRunXp(1, 6, 5);
    expect(result.level).toBe(2);
    expect(result.xp).toBe(1);
    expect(result.levelsGained).toBe(1);
    expect(result.xpToNext).toBe(xpRequiredForLevel(2));
  });

  it("enchaîne plusieurs niveaux d'un seul gain", () => {
    const first = xpRequiredForLevel(1);
    const second = xpRequiredForLevel(2);
    const result = applyRunXp(1, 0, first + second + 2);
    expect(result.level).toBe(3);
    expect(result.xp).toBe(2);
    expect(result.levelsGained).toBe(2);
  });
});

describe("aimant à XP de base", () => {
  it("attire seulement dans un rayon d'environ 30–40 px", () => {
    const chassis = CHASSIS[DEFAULT_CHASSIS_ID];
    expect(chassis).toBeDefined();
    const magnetRadius = (chassis?.pickupRadius ?? 0) * GEM_MAGNET_FACTOR;
    expect(magnetRadius).toBeGreaterThanOrEqual(30);
    expect(magnetRadius).toBeLessThanOrEqual(40);

    const outside = createGame({ seed: 41, autoSpawn: false });
    outside.gems.push({ id: 80, x: magnetRadius + 8, y: 0, value: 1, radius: GEM_RADIUS });
    stepGame(outside, { x: 0, y: 0 }, FIXED_DT);
    expect(outside.gems[0]?.x).toBe(magnetRadius + 8);

    const inside = createGame({ seed: 42, autoSpawn: false });
    const insideStart = magnetRadius - 3;
    inside.gems.push({ id: 81, x: insideStart, y: 0, value: 1, radius: GEM_RADIUS });
    stepGame(inside, { x: 0, y: 0 }, FIXED_DT);
    expect(inside.gems.length === 0 || (inside.gems[0]?.x ?? insideStart) < insideStart).toBe(true);
  });

  it("conserve une gemme non ramassée après plus de 5 minutes au sol", () => {
    const game = createGame({ seed: 43, autoSpawn: false });
    game.weapons = [];
    game.player.pickupRadius = 0;
    game.gems.push({
      id: 82,
      x: 400,
      y: 0,
      value: 7,
      radius: GEM_RADIUS,
      lifeMs: 40,
    });
    const steps = Math.ceil(301_000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, { x: 0, y: 0 }, FIXED_DT);
    }
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(7);
    expect(game.xp).toBe(0);
  });

  it("fusionne les gemmes au-delà du seuil sans perdre d'XP", () => {
    const game = createGame({ seed: 44, autoSpawn: false });
    game.weapons = [];
    game.player.pickupRadius = 0;
    let total = 0;
    for (let i = 0; i < MAX_GEMS + 17; i += 1) {
      const value = 1 + (i % 5);
      total += value;
      game.gems.push({
        id: 200 + i,
        x: 300 + (i % 20),
        y: 180 + Math.floor(i / 20),
        value,
        radius: GEM_RADIUS,
      });
    }
    stepGame(game, { x: 0, y: 0 }, FIXED_DT);
    expect(game.gems.length).toBeLessThanOrEqual(MAX_GEMS);
    expect(game.gems.reduce((sum, gem) => sum + gem.value, 0)).toBe(total);
    expect(game.gems.some((gem) => gem.radius > GEM_RADIUS)).toBe(true);
    expect(game.gems.every((gem) => gem.radius <= GEM_RADIUS + 5)).toBe(true);
  });
});
