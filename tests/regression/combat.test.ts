import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_ORBITAL_RADIUS,
  BIG_BOSS_ORBITAL_TELEGRAPH_MS,
  DASH,
  LIGHTNING_STRIKE_RADIUS,
  LIGHTNING_TELEGRAPH_MS,
} from "../../src/data";
import { segmentAabbEntryT } from "../../src/engine/collision";
import { startDynamicEvent } from "../../src/engine/events";
import { FIXED_DT } from "../../src/engine/loop";
import { clipSegmentAgainstObstacles, hasClearObstaclePath } from "../../src/engine/obstacles";
import { createGame, spawnBigBoss, spawnEnemy, stepGame } from "../../src/engine/simulation";
import { tickSpawnDirector } from "../../src/engine/spawn";
import type { GameState, ObstacleState } from "../../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function wall(x: number, y: number, halfWidth = 22, halfHeight = 80): ObstacleState {
  return { id: 77, kind: "wall", x, y, halfWidth, halfHeight };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

describe("combat et obstacles", () => {
  it("touche au contact et au projectile un ennemi plus large près d'une frontière de cellule", () => {
    const contact = createGame({ seed: 2004, autoSpawn: false });
    contact.weapons = [];
    contact.player.x = 40;
    contact.player.y = 0;
    const brute = spawnEnemy(contact, "scrapDrone", 65, 0);
    brute.radius = 24;
    const hp = contact.player.hp;
    stepGame(contact, idle(), FIXED_DT);
    expect(contact.player.hp).toBe(hp - brute.contactDamage);

    const shot = createGame({ seed: 2005, autoSpawn: false });
    shot.weapons = [];
    const target = spawnEnemy(shot, "scrapDrone", 65, 0);
    target.radius = 24;
    target.hp = 80;
    target.maxHp = 80;
    shot.projectiles.push({
      id: 77,
      x: 40,
      y: 0,
      vx: 0,
      vy: 0,
      damage: 10,
      radius: 4,
      lifeMs: 400,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    stepGame(shot, idle(), FIXED_DT);
    expect(shot.enemies[0]?.hp).toBe(70);
  });

  it("ne lance pas une formation avant son déblocage", () => {
    const game = createGame({ seed: 2006, autoSpawn: false });
    game.weapons = [];
    game.timeMs = 1000;
    game.nextFormationMs = 0;
    game.spawnBudget = 0;
    game.specialistBudget = 0;
    tickSpawnDirector(game, FIXED_DT);
    expect(game.formationCount).toBe(0);
    expect(game.enemies).toHaveLength(0);
  });

  it("garde les i-frames pendant toute la durée du dash, dernière frame comprise", () => {
    const game = createGame({ seed: 2008, autoSpawn: false });
    game.weapons = [];
    const enemy = spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);

    let guard = 0;
    while (game.player.dashing && game.player.dashMs > 0 && guard < 20) {
      enemy.x = game.player.x;
      enemy.y = game.player.y;
      enemy.contactCooldownMs = 0;
      stepGame(game, idle(), FIXED_DT);
      expect(game.player.hp).toBe(hp);
      guard += 1;
    }

    expect(game.player.dashMs).toBe(0);
    expect(game.player.dashing).toBe(true);
    enemy.x = game.player.x;
    enemy.y = game.player.y;
    enemy.contactCooldownMs = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.dashing).toBe(false);
    expect(game.player.hp).toBeLessThan(hp);
  });

  it("sépare deux ennemis empilés au même point", () => {
    const game = createGame({ seed: 2010, autoSpawn: false });
    game.weapons = [];
    const a = spawnEnemy(game, "scrapDrone", 80, 0);
    const b = spawnEnemy(game, "scrapDrone", 80, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0);
  });

  it("détecte l'entrée d'un segment dans un AABB et coupe le laser au mur", () => {
    expect(segmentAabbEntryT(-40, 0, 40, 0, -10, -20, 10, 20)).toBeCloseTo(0.375);
    const clipped = clipSegmentAgainstObstacles([wall(0, 0)], -80, 0, 80, 0, 0);
    expect(clipped.x).toBeLessThan(0);
    expect(hasClearObstaclePath([wall(0, 0)], -80, 0, 80, 0)).toBe(false);
    expect(hasClearObstaclePath([wall(0, 0)], -80, 0, -40, 0)).toBe(true);
  });

  it("empêche un laser Sniper de toucher à travers un obstacle", () => {
    const game = createGame({ seed: 3001, autoSpawn: false });
    isolate(game);
    game.player.x = 0;
    game.player.y = 0;
    game.obstacles = [wall(90, 0)];
    const sniper = spawnEnemy(game, "sniper", 220, 0);
    sniper.telegraphMs = 1;
    sniper.aimLocked = true;
    sniper.aimX = 0;
    sniper.aimY = 0;
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.lasers.length).toBeGreaterThan(0);
    expect(game.player.hp).toBe(hp);
    const beam = game.lasers[0];
    expect(beam).toBeDefined();
    if (!beam) {
      return;
    }
    expect(beam.x2).toBeGreaterThan(90);
  });

  it("respecte le dash dès la frame d'appui quand une frappe orbitale détone", () => {
    const game = createGame({ seed: 3003, autoSpawn: false });
    isolate(game);
    const boss = spawnBigBoss(game, 240, 0);
    expect(boss).not.toBeNull();
    game.player.x = 0;
    game.player.y = 0;
    game.orbitalStrikes.push({
      id: 88,
      x: 0,
      y: 0,
      radius: BIG_BOSS_ORBITAL_RADIUS,
      phase: "telegraph",
      remainingMs: 1,
      telegraphMaxMs: BIG_BOSS_ORBITAL_TELEGRAPH_MS,
      damage: 22,
    });
    const hp = game.player.hp;
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);
    expect(game.player.hp).toBe(hp);
    expect(DASH.durationMs).toBeGreaterThan(0);
  });

  it("n'accorde plus de kills après la mort de l'exo-squelette sur le même tick", () => {
    const game = createGame({ seed: 3006, autoSpawn: false, weaponId: "pulse" });
    game.autoSpawn = false;
    game.obstacles = [];
    game.player.hp = 1;
    game.player.maxHp = 100;
    const sniper = spawnEnemy(game, "sniper", 180, 0);
    sniper.telegraphMs = 1;
    sniper.aimLocked = true;
    sniper.aimX = game.player.x;
    sniper.aimY = game.player.y;
    const prey = spawnEnemy(game, "scrapDrone", 80, 40);
    prey.hp = 1;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("gameover");
    expect(game.kills).toBe(0);
    expect(game.enemies.some((enemy) => enemy.id === prey.id)).toBe(true);
  });

  it("bloque les dégâts d'éclair à travers un obstacle", () => {
    const game = createGame({ seed: 3007, autoSpawn: false });
    isolate(game);
    game.player.hp = 100;
    game.player.maxHp = 100;
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    const strike = game.lightningStrikes[0];
    expect(strike).toBeDefined();
    if (!strike) {
      return;
    }
    game.lightningStrikes = [
      {
        ...strike,
        x: 0,
        y: 0,
        radius: LIGHTNING_STRIKE_RADIUS,
        phase: "telegraph",
        remainingMs: 1,
        telegraphMaxMs: LIGHTNING_TELEGRAPH_MS,
      },
    ];
    game.obstacles = [wall(24, 0, 8, 40)];
    game.player.x = 48;
    game.player.y = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(100);
  });
});
