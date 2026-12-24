import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState, LaserBeam } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function sniperDef() {
  const def = ENEMIES.sniper;
  expect(def).toBeDefined();
  if (!def?.laser) {
    throw new Error("Définition Sniper manquante");
  }
  return def;
}

function distToPlayer(game: GameState, x: number, y: number): number {
  return Math.hypot(game.player.x - x, game.player.y - y);
}

function liveSniper(game: GameState, id: number) {
  return game.enemies.find((enemy) => enemy.id === id);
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

function laserBeams(game: GameState): Array<LaserBeam> {
  return game.lasers;
}

describe("Sniper", () => {
  it("se place à longue distance puis s'arrête pour viser", () => {
    const game = createGame({ seed: 81, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    const sniper = spawnEnemy(game, "sniper", 560, 0);
    const startDist = distToPlayer(game, sniper.x, sniper.y);

    for (let i = 0; i < 420; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const held = liveSniper(game, sniper.id);
    expect(held).toBeDefined();
    if (!held) {
      return;
    }
    const heldDist = distToPlayer(game, held.x, held.y);
    expect(heldDist).toBeLessThan(startDist);
    expect(heldDist).toBeGreaterThanOrEqual(laser.preferredRange - laser.rangeSlack - 10);
    expect(heldDist).toBeLessThanOrEqual(laser.preferredRange + laser.rangeSlack + 10);
    expect(heldDist).toBeGreaterThan(300);
  });

  it("suit le joueur pendant la visée puis verrouille la direction", () => {
    const game = createGame({ seed: 82, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    const sniper = spawnEnemy(game, "sniper", laser.preferredRange, 0);

    const tracking = stepUntil(game, () => {
      const current = liveSniper(game, sniper.id);
      return (current?.telegraphMs ?? 0) > laser.lockMs + 80;
    }, 120);
    expect(tracking).toBe(true);

    game.player.y = 70;
    stepGame(game, idle(), FIXED_DT);
    const followed = liveSniper(game, sniper.id);
    expect(followed).toBeDefined();
    if (!followed) {
      return;
    }
    expect(followed.aimLocked).toBe(false);
    expect(followed.aimY).toBeCloseTo(game.player.y, 5);

    const locked = stepUntil(game, () => liveSniper(game, sniper.id)?.aimLocked === true, 80);
    expect(locked).toBe(true);
    const lockedSniper = liveSniper(game, sniper.id);
    expect(lockedSniper).toBeDefined();
    if (!lockedSniper) {
      return;
    }
    const lockedAimX = lockedSniper.aimX;
    const lockedAimY = lockedSniper.aimY;
    expect(lockedSniper.telegraphMs).toBeLessThanOrEqual(laser.lockMs);
    expect(lockedSniper.telegraphMs).toBeGreaterThan(0);

    game.player.y = -90;
    stepGame(game, idle(), FIXED_DT);
    const stillLocked = liveSniper(game, sniper.id);
    expect(stillLocked).toBeDefined();
    if (!stillLocked) {
      return;
    }
    expect(stillLocked.aimLocked).toBe(true);
    expect(stillLocked.aimX).toBeCloseTo(lockedAimX, 5);
    expect(stillLocked.aimY).toBeCloseTo(lockedAimY, 5);
    expect(laserBeams(game)).toHaveLength(0);
  });

  it("tire un laser le long de la ligne verrouillée", () => {
    const game = createGame({ seed: 83, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    const sniper = spawnEnemy(game, "sniper", laser.preferredRange, 0);

    const locked = stepUntil(game, () => liveSniper(game, sniper.id)?.aimLocked === true, 160);
    expect(locked).toBe(true);
    const lockedSniper = liveSniper(game, sniper.id);
    expect(lockedSniper).toBeDefined();
    if (!lockedSniper) {
      return;
    }
    const lockedAimX = lockedSniper.aimX;
    const lockedAimY = lockedSniper.aimY;

    game.player.y = 120;
    const fired = stepUntil(game, () => laserBeams(game).length > 0, 40);
    expect(fired).toBe(true);

    const beam = laserBeams(game)[0];
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }
    const dirX = lockedAimX - sniper.x;
    const dirY = lockedAimY - sniper.y;
    const beamDx = beam.x2 - beam.x1;
    const beamDy = beam.y2 - beam.y1;
    const cross = dirX * beamDy - dirY * beamDx;
    expect(Math.abs(cross)).toBeLessThan(8);
    expect(beam.lifeMs).toBeGreaterThan(0);
    expect(beam.lifeMs).toBeLessThanOrEqual(160);
    expect(beam.color).toBe(laser.beamColor);
  });

  it("inflige des dégâts si le joueur reste sur la ligne", () => {
    const game = createGame({ seed: 84, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    spawnEnemy(game, "sniper", laser.preferredRange, 0);
    const hp = game.player.hp;

    const fired = stepUntil(game, () => laserBeams(game).length > 0, 180);
    expect(fired).toBe(true);
    expect(game.player.hp).toBe(hp - laser.beamDamage);
  });

  it("n'inflige rien si le joueur quitte la ligne verrouillée", () => {
    const game = createGame({ seed: 85, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    const sniper = spawnEnemy(game, "sniper", laser.preferredRange, 0);
    const hp = game.player.hp;

    const locked = stepUntil(game, () => liveSniper(game, sniper.id)?.aimLocked === true, 160);
    expect(locked).toBe(true);

    game.player.y = 80;
    const fired = stepUntil(game, () => laserBeams(game).length > 0, 40);
    expect(fired).toBe(true);
    expect(game.player.hp).toBe(hp);
  });

  it("laisse le dash traverser le laser sans dégâts", () => {
    const game = createGame({ seed: 86, autoSpawn: false });
    game.weapons = [];
    const def = sniperDef();
    const laser = def.laser;
    if (!laser) {
      return;
    }
    const sniper = spawnEnemy(game, "sniper", laser.preferredRange, 0);
    const hp = game.player.hp;

    const aboutToFire = stepUntil(game, () => {
      const current = liveSniper(game, sniper.id);
      return (current?.telegraphMs ?? 0) > 0 && (current?.telegraphMs ?? 0) <= 20;
    }, 180);
    expect(aboutToFire).toBe(true);

    const fired = stepUntil(
      game,
      () => laserBeams(game).length > 0,
      8,
      { x: 0, y: 1, dash: true },
    );
    expect(fired).toBe(true);
    expect(game.player.dashing).toBe(true);
    expect(game.player.hp).toBe(hp);
  });

  it("droppe plus d'XP que le Tireur et ne peut pas être Élite", () => {
    const shooter = ENEMIES.shooter;
    const sniper = ENEMIES.sniper;
    expect(shooter).toBeDefined();
    expect(sniper).toBeDefined();
    if (!shooter || !sniper) {
      return;
    }
    expect(sniper.xp).toBeGreaterThan(shooter.xp);
    expect(sniper.xp).toBe(4);
    expect(sniper.laser?.fireCooldownMs).toBeGreaterThanOrEqual(2000);
    expect(sniper.laser?.fireCooldownMs).toBeLessThanOrEqual(2200);
    expect(sniper.laser?.telegraphMs).toBe(1000);
    expect(sniper.laser?.lockMs).toBe(330);
    expect(sniper.canBeElite).toBe(false);
    expect(shooter.canBeElite).toBe(true);
    expect(ENEMIES.scrapDrone?.canBeElite).toBe(true);

    const game = createGame({ seed: 87, autoSpawn: false });
    const enemy = spawnEnemy(game, "sniper", 40, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.kills).toBe(1);
    expect(game.gems[0]?.value).toBe(sniper.xp);
  });
});
