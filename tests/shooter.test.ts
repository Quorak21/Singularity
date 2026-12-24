import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState, ProjectileState } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function shooterDef() {
  const def = ENEMIES.shooter;
  expect(def).toBeDefined();
  if (!def?.ranged) {
    throw new Error("Définition Tireur manquante");
  }
  return def;
}

function distToPlayer(game: GameState, x: number, y: number): number {
  return Math.hypot(game.player.x - x, game.player.y - y);
}

function enemyShots(game: GameState): Array<ProjectileState> {
  return game.projectiles.filter((shot) => shot.owner === "enemy");
}

function stepUntil(
  game: GameState,
  predicate: () => boolean,
  maxSteps: number,
  input = idle(),
): boolean {
  for (let i = 0; i < maxSteps; i += 1) {
    if (predicate()) {
      return true;
    }
    stepGame(game, input, FIXED_DT);
  }
  return predicate();
}

describe("Tireur", () => {
  it("se rapproche jusqu'à la portée de confort puis maintient la distance", () => {
    const game = createGame({ seed: 61, autoSpawn: false });
    game.weapons = [];
    const def = shooterDef();
    const ranged = def.ranged;
    if (!ranged) {
      return;
    }
    const shooter = spawnEnemy(game, "shooter", 500, 0);
    const startDist = distToPlayer(game, shooter.x, shooter.y);

    for (let i = 0; i < 360; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const held = game.enemies.find((enemy) => enemy.id === shooter.id);
    expect(held).toBeDefined();
    if (!held) {
      return;
    }
    const heldDist = distToPlayer(game, held.x, held.y);
    expect(heldDist).toBeLessThan(startDist);
    expect(heldDist).toBeGreaterThanOrEqual(ranged.preferredRange - ranged.rangeSlack - 8);
    expect(heldDist).toBeLessThanOrEqual(ranged.preferredRange + ranged.rangeSlack + 8);
  });

  it("s'éloigne si le joueur est trop proche", () => {
    const game = createGame({ seed: 62, autoSpawn: false });
    game.weapons = [];
    const def = shooterDef();
    const ranged = def.ranged;
    if (!ranged) {
      return;
    }
    const shooter = spawnEnemy(game, "shooter", 90, 0);
    const startDist = distToPlayer(game, shooter.x, shooter.y);

    for (let i = 0; i < 180; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const held = game.enemies.find((enemy) => enemy.id === shooter.id);
    expect(held).toBeDefined();
    if (!held) {
      return;
    }
    expect(distToPlayer(game, held.x, held.y)).toBeGreaterThan(startDist);
    expect(distToPlayer(game, held.x, held.y)).toBeGreaterThan(ranged.preferredRange - ranged.rangeSlack - 12);
  });

  it("télégraphie avant de tirer un projectile ennemi vers le joueur", () => {
    const game = createGame({ seed: 63, autoSpawn: false });
    game.weapons = [];
    const def = shooterDef();
    const ranged = def.ranged;
    if (!ranged) {
      return;
    }
    const shooter = spawnEnemy(game, "shooter", ranged.preferredRange, 0);

    const telegraphed = stepUntil(game, () => {
      const current = game.enemies.find((enemy) => enemy.id === shooter.id);
      return (current?.telegraphMs ?? 0) > 0;
    }, 90);
    expect(telegraphed).toBe(true);
    expect(enemyShots(game)).toHaveLength(0);

    const fired = stepUntil(game, () => enemyShots(game).length > 0, 40);
    expect(fired).toBe(true);

    const shot = enemyShots(game)[0];
    expect(shot).toBeDefined();
    if (!shot) {
      return;
    }
    expect(shot.owner).toBe("enemy");
    expect(shot.color).toBe(ranged.projectileColor);
    expect(shot.vx).toBeLessThan(0);
    expect(Math.abs(shot.vy)).toBeLessThan(20);
    expect(Math.hypot(shot.vx, shot.vy)).toBeCloseTo(ranged.projectileSpeed);
  });

  it("inflige des dégâts au joueur à l'impact du projectile", () => {
    const game = createGame({ seed: 64, autoSpawn: false });
    const def = shooterDef();
    const ranged = def.ranged;
    if (!ranged) {
      return;
    }
    const hp = game.player.hp;
    game.projectiles.push({
      id: 900,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      damage: ranged.projectileDamage,
      radius: ranged.projectileRadius,
      lifeMs: 800,
      color: ranged.projectileColor,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
    });

    stepGame(game, idle(), FIXED_DT);

    expect(game.player.hp).toBe(hp - ranged.projectileDamage);
    expect(game.projectiles.some((shot) => shot.owner === "enemy")).toBe(false);
  });

  it("laisse le dash traverser un projectile sans dégâts", () => {
    const game = createGame({ seed: 65, autoSpawn: false });
    const def = shooterDef();
    const ranged = def.ranged;
    if (!ranged) {
      return;
    }
    const hp = game.player.hp;
    game.projectiles.push({
      id: 901,
      x: 18,
      y: 0,
      vx: -ranged.projectileSpeed,
      vy: 0,
      damage: ranged.projectileDamage,
      radius: ranged.projectileRadius,
      lifeMs: 800,
      color: ranged.projectileColor,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
    });

    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);

    expect(game.player.dashing).toBe(true);
    expect(game.player.hp).toBe(hp);
    expect(game.projectiles.some((shot) => shot.owner === "enemy")).toBe(true);
  });

  it("droppe plus d'XP que le Chasseur", () => {
    const hunter = ENEMIES.scrapDrone;
    const shooter = ENEMIES.shooter;
    expect(hunter).toBeDefined();
    expect(shooter).toBeDefined();
    if (!hunter || !shooter) {
      return;
    }
    expect(shooter.xp).toBeGreaterThan(hunter.xp);

    const game = createGame({ seed: 66, autoSpawn: false });
    const enemy = spawnEnemy(game, "shooter", 40, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.kills).toBe(1);
    expect(game.gems[0]?.value).toBe(shooter.xp);
  });
});
