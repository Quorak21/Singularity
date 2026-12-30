import { describe, expect, it } from "vitest";
import {
  ARENA,
  DASH,
  DYNAMIC_EVENT_FIRST_MS,
  DYNAMIC_EVENT_INTERVAL_MS,
  DYNAMIC_EVENTS,
  GEM_RADIUS,
  GRAVITY_BOSS_PULL_FACTOR,
  GRAVITY_PLAYER_PULL_RATIO,
  GRAVITY_SHIFT_DURATION_MS,
  GRAVITY_WELL_COUNT_MAX,
  GRAVITY_WELL_COUNT_MIN,
  GRAVITY_WELL_CORE_RADIUS,
  GRAVITY_WELL_EDGE_FORCE,
  GRAVITY_WELL_MIN_SEPARATION,
  GRAVITY_WELL_NEAR_COUNT,
  GRAVITY_WELL_NEAR_MAX,
  GRAVITY_WELL_NEAR_MIN,
  GRAVITY_WELL_PLAYER_CLEARANCE,
  GRAVITY_WELL_RADIUS_MAX,
  GRAVITY_WELL_RADIUS_MIN,
  RELAY_ENEMY_ID,
  SCRAP_RADIUS,
  gravityWellFalloff,
} from "../src/data";
import { startDynamicEvent } from "../src/engine/events";
import { writeGravityPull } from "../src/engine/gravity";
import { FIXED_DT } from "../src/engine/loop";
import { circleHitsAnyObstacle } from "../src/engine/obstacles";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  spawnMiniBoss,
  stepGame,
} from "../src/engine/simulation";
import type { GameState, GravityWell } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  survive(game);
}

function pin(entity: { x: number; y: number }, x: number, y: number): void {
  entity.x = x;
  entity.y = y;
}

function stepMs(
  game: GameState,
  durationMs: number,
  input: { x: number; y: number; dash?: boolean } = idle(),
): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, { x: input.x, y: input.y, dash: input.dash ?? false }, FIXED_DT);
  }
}

function armWell(game: GameState, x: number, y: number, radius = 450): GravityWell {
  expect(startDynamicEvent(game, "gravityShift")).toBe(true);
  const well: GravityWell = {
    id: 8801,
    x,
    y,
    radius,
    coreRadius: GRAVITY_WELL_CORE_RADIUS,
  };
  game.gravityWells = [well];
  if (game.activeEvent) {
    game.activeEvent.remainingMs = 12_000;
    game.activeEvent.durationMs = GRAVITY_SHIFT_DURATION_MS;
  }
  return well;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

describe("Anomalie gravitationnelle", () => {
  it("déclare une durée de 18 s et un falloff plat, sans NaN au centre", () => {
    expect(GRAVITY_SHIFT_DURATION_MS).toBe(18_000);
    expect(DYNAMIC_EVENTS.gravityShift.name).toBe("Anomalie gravitationnelle");
    expect(DYNAMIC_EVENTS.gravityShift.hudTitle).toBe("Anomalie gravitationnelle !");
    expect(GRAVITY_WELL_EDGE_FORCE).toBeGreaterThanOrEqual(0.45);
    expect(gravityWellFalloff(0, 450)).toBe(1);
    expect(gravityWellFalloff(450, 450)).toBe(0);
    expect(gravityWellFalloff(449, 450)).toBeGreaterThanOrEqual(GRAVITY_WELL_EDGE_FORCE);
    expect(gravityWellFalloff(225, 450)).toBeGreaterThan(gravityWellFalloff(360, 450));
    const out = { x: 1, y: 1 };
    writeGravityPull(
      [{ id: 1, x: 0, y: 0, radius: 300, coreRadius: 28 }],
      0,
      0,
      80,
      1,
      out,
    );
    expect(Number.isFinite(out.x)).toBe(true);
    expect(Number.isFinite(out.y)).toBe(true);
    expect(out.x).toBe(0);
    expect(out.y).toBe(0);
  });

  it("fait apparaître 5 à 6 puits valides, dont 2 proches, hors obstacles", () => {
    const game = createGame({ seed: 3101, autoSpawn: false });
    isolate(game);
    game.obstacles.push({
      id: 9101,
      kind: "block",
      x: 120,
      y: 40,
      halfWidth: 48,
      halfHeight: 48,
    });
    game.player.x = 0;
    game.player.y = 0;
    expect(startDynamicEvent(game, "gravityShift")).toBe(true);
    expect(game.activeEvent?.id).toBe("gravityShift");
    expect(game.activeEvent?.durationMs).toBe(GRAVITY_SHIFT_DURATION_MS);
    expect(game.gravityWells.length).toBeGreaterThanOrEqual(GRAVITY_WELL_COUNT_MIN);
    expect(game.gravityWells.length).toBeLessThanOrEqual(GRAVITY_WELL_COUNT_MAX);
    const nearWells = game.gravityWells.filter((well) => {
      const wellDist = dist(well.x, well.y, game.player.x, game.player.y);
      return wellDist >= GRAVITY_WELL_NEAR_MIN && wellDist <= GRAVITY_WELL_NEAR_MAX;
    });
    expect(nearWells.length).toBeGreaterThanOrEqual(GRAVITY_WELL_NEAR_COUNT);

    for (const well of game.gravityWells) {
      expect(well.radius).toBeGreaterThanOrEqual(GRAVITY_WELL_RADIUS_MIN);
      expect(well.radius).toBeLessThanOrEqual(GRAVITY_WELL_RADIUS_MAX);
      expect(Math.abs(well.x)).toBeLessThanOrEqual(ARENA.halfWidth - well.coreRadius + 1e-6);
      expect(Math.abs(well.y)).toBeLessThanOrEqual(ARENA.halfHeight - well.coreRadius + 1e-6);
      expect(circleHitsAnyObstacle(game.obstacles, well.x, well.y, well.coreRadius)).toBe(false);
      expect(dist(well.x, well.y, game.player.x, game.player.y)).toBeGreaterThanOrEqual(
        GRAVITY_WELL_PLAYER_CLEARANCE,
      );
    }
    for (let i = 0; i < game.gravityWells.length; i += 1) {
      for (let j = i + 1; j < game.gravityWells.length; j += 1) {
        const a = game.gravityWells[i];
        const b = game.gravityWells[j];
        if (!a || !b) {
          continue;
        }
        expect(dist(a.x, a.y, b.x, b.y)).toBeGreaterThanOrEqual(GRAVITY_WELL_MIN_SEPARATION);
      }
    }
  });

  it("attire clairement dès le bord du rayon, en 1 s, ennemis et gemmes compris", () => {
    const game = createGame({ seed: 3112, autoSpawn: false });
    isolate(game);
    pin(game.player, 520, 520);
    const well = armWell(game, 0, 0, 450);
    const hunter = spawnEnemy(game, "scrapDrone", 438, 0);
    hunter.moveSpeed = 0;
    game.gems.push({ id: 701, x: 0, y: 438, value: 1, radius: GEM_RADIUS });
    const hunterBefore = dist(hunter.x, hunter.y, well.x, well.y);
    const gemBefore = dist(0, 438, well.x, well.y);
    expect(hunterBefore).toBeLessThan(well.radius);
    expect(hunterBefore).toBeGreaterThan(well.radius - 20);
    stepMs(game, 1000);
    const liveHunter = game.enemies.find((enemy) => enemy.id === hunter.id);
    const gem = game.gems.find((item) => item.id === 701);
    expect(liveHunter).toBeDefined();
    expect(gem).toBeDefined();
    if (liveHunter) {
      expect(hunterBefore - dist(liveHunter.x, liveHunter.y, well.x, well.y)).toBeGreaterThan(40);
    }
    if (gem) {
      expect(gemBefore - dist(gem.x, gem.y, well.x, well.y)).toBeGreaterThan(40);
    }
  });

  it("attire le joueur, les ennemis, les gemmes, les Scraps et les projectiles", () => {
    const game = createGame({ seed: 3102, autoSpawn: false });
    isolate(game);
    pin(game.player, 200, 200);
    const well = armWell(game, 0, 0, 450);
    const hunter = spawnEnemy(game, "scrapDrone", 110, 40);
    hunter.moveSpeed = 0;
    const shooter = spawnEnemy(game, "shooter", 120, -30);
    shooter.moveSpeed = 0;
    const sniper = spawnEnemy(game, "sniper", -100, 50);
    sniper.moveSpeed = 0;
    const jammer = spawnEnemy(game, "jammer", -90, -60);
    jammer.moveSpeed = 0;
    const elite = spawnEnemy(game, "scrapDrone", 70, 80, true);
    elite.moveSpeed = 0;
    game.gems.push({ id: 501, x: 80, y: 70, value: 1, radius: GEM_RADIUS });
    game.scrapDrops.push({ id: 502, x: -75, y: 65, value: 2, radius: SCRAP_RADIUS });
    game.projectiles.push(
      {
        id: 503,
        x: 20,
        y: 170,
        vx: 40,
        vy: 0,
        damage: 8,
        radius: 4,
        lifeMs: 4000,
        color: 0xff_ff_ff,
        pierceRemaining: 0,
        hitIds: [],
        owner: "player",
      },
      {
        id: 504,
        x: -20,
        y: -170,
        vx: -40,
        vy: 0,
        damage: 8,
        radius: 7,
        lifeMs: 4000,
        color: 0xff_4a_d2,
        pierceRemaining: 0,
        hitIds: [],
        owner: "enemy",
      },
    );

    const playerBefore = dist(game.player.x, game.player.y, well.x, well.y);
    const hunterBefore = dist(hunter.x, hunter.y, well.x, well.y);
    const shooterBefore = dist(shooter.x, shooter.y, well.x, well.y);
    const sniperBefore = dist(sniper.x, sniper.y, well.x, well.y);
    const jammerBefore = dist(jammer.x, jammer.y, well.x, well.y);
    const eliteBefore = dist(elite.x, elite.y, well.x, well.y);
    const gemBefore = dist(80, 70, well.x, well.y);
    const scrapBefore = dist(-75, 65, well.x, well.y);
    const playerShot = game.projectiles[0];
    const enemyShot = game.projectiles[1];
    expect(playerShot).toBeDefined();
    expect(enemyShot).toBeDefined();
    const playerVyBefore = playerShot?.vy ?? 0;
    const enemyVyBefore = enemyShot?.vy ?? 0;

    stepMs(game, 700);

    expect(dist(game.player.x, game.player.y, well.x, well.y)).toBeLessThan(playerBefore);
    const liveHunter = game.enemies.find((enemy) => enemy.id === hunter.id);
    const liveShooter = game.enemies.find((enemy) => enemy.id === shooter.id);
    const liveSniper = game.enemies.find((enemy) => enemy.id === sniper.id);
    const liveJammer = game.enemies.find((enemy) => enemy.id === jammer.id);
    const liveElite = game.enemies.find((enemy) => enemy.id === elite.id);
    expect(liveHunter).toBeDefined();
    expect(liveShooter).toBeDefined();
    expect(liveSniper).toBeDefined();
    expect(liveJammer).toBeDefined();
    expect(liveElite).toBeDefined();
    if (liveHunter && liveShooter && liveSniper && liveJammer && liveElite) {
      expect(dist(liveHunter.x, liveHunter.y, well.x, well.y)).toBeLessThan(hunterBefore);
      expect(dist(liveShooter.x, liveShooter.y, well.x, well.y)).toBeLessThan(shooterBefore);
      expect(dist(liveSniper.x, liveSniper.y, well.x, well.y)).toBeLessThan(sniperBefore);
      expect(dist(liveJammer.x, liveJammer.y, well.x, well.y)).toBeLessThan(jammerBefore);
      expect(dist(liveElite.x, liveElite.y, well.x, well.y)).toBeLessThan(eliteBefore);
    }
    const gem = game.gems.find((item) => item.id === 501);
    const scrap = game.scrapDrops.find((item) => item.id === 502);
    expect(gem).toBeDefined();
    expect(scrap).toBeDefined();
    if (gem && scrap) {
      expect(dist(gem.x, gem.y, well.x, well.y)).toBeLessThan(gemBefore);
      expect(dist(scrap.x, scrap.y, well.x, well.y)).toBeLessThan(scrapBefore);
    }
    const livePlayerShot = game.projectiles.find((shot) => shot.id === 503);
    const liveEnemyShot = game.projectiles.find((shot) => shot.id === 504);
    expect(livePlayerShot).toBeDefined();
    expect(liveEnemyShot).toBeDefined();
    expect((livePlayerShot?.vy ?? 0) < playerVyBefore).toBe(true);
    expect((liveEnemyShot?.vy ?? 0) > enemyVyBefore).toBe(true);
    expect(game.player.hp).toBe(10_000);
  });

  it("laisse Relais, obstacles et coffres immobiles", () => {
    const game = createGame({ seed: 3103, autoSpawn: false });
    isolate(game);
    pin(game.player, 400, 400);
    armWell(game, 0, 0, 450);
    const relay = spawnEnemy(game, RELAY_ENEMY_ID, 60, 20);
    game.obstacles.push({
      id: 9201,
      kind: "block",
      x: -80,
      y: 10,
      halfWidth: 36,
      halfHeight: 36,
    });
    game.chests.push({ id: 9301, x: 40, y: -70, radius: 18 });
    const relayX = relay.x;
    const relayY = relay.y;
    const obstacleX = game.obstacles[0]?.x ?? 0;
    const obstacleY = game.obstacles[0]?.y ?? 0;
    const chestX = game.chests[0]?.x ?? 0;
    const chestY = game.chests[0]?.y ?? 0;
    stepMs(game, 800);
    expect(relay.x).toBe(relayX);
    expect(relay.y).toBe(relayY);
    expect(game.obstacles[0]?.x).toBe(obstacleX);
    expect(game.obstacles[0]?.y).toBe(obstacleY);
    expect(game.chests[0]?.x).toBe(chestX);
    expect(game.chests[0]?.y).toBe(chestY);
  });

  it("n'attire les boss que très faiblement", () => {
    const hunterGame = createGame({ seed: 3104, autoSpawn: false });
    isolate(hunterGame);
    pin(hunterGame.player, 420, 420);
    armWell(hunterGame, 0, 0, 450);
    const hunter = spawnEnemy(hunterGame, "scrapDrone", 90, 0);
    hunter.moveSpeed = 0;
    const hunterBefore = hunter.x;
    stepMs(hunterGame, 600);
    const hunterMoved = Math.abs(hunter.x - hunterBefore);

    const miniGame = createGame({ seed: 3105, autoSpawn: false });
    isolate(miniGame);
    pin(miniGame.player, 420, 420);
    armWell(miniGame, 0, 0, 450);
    const miniBoss = spawnMiniBoss(miniGame, 90, 0);
    expect(miniBoss).toBeDefined();
    if (!miniBoss) {
      throw new Error("Broyeur manquant");
    }
    miniBoss.moveSpeed = 0;
    const miniBefore = miniBoss.x;
    stepMs(miniGame, 600);
    const miniMoved = Math.abs(miniBoss.x - miniBefore);

    const bigGame = createGame({ seed: 3106, autoSpawn: false });
    isolate(bigGame);
    pin(bigGame.player, 420, 420);
    armWell(bigGame, 0, 0, 450);
    const bigBoss = spawnBigBoss(bigGame, 90, 0);
    expect(bigBoss).toBeDefined();
    if (!bigBoss) {
      throw new Error("Noyau Oméga manquant");
    }
    bigBoss.moveSpeed = 0;
    const bigBefore = bigBoss.x;
    stepMs(bigGame, 600);
    const bigMoved = Math.abs(bigBoss.x - bigBefore);

    expect(hunterMoved).toBeGreaterThan(40);
    expect(miniMoved).toBeLessThan(hunterMoved * (GRAVITY_BOSS_PULL_FACTOR + 0.12));
    expect(bigMoved).toBeLessThan(hunterMoved * (GRAVITY_BOSS_PULL_FACTOR + 0.12));
  });

  it("plafonne l'attraction du joueur pour qu'il puisse toujours s'éloigner", () => {
    const game = createGame({ seed: 3107, autoSpawn: false });
    isolate(game);
    pin(game.player, 18, 0);
    armWell(game, 0, 0, 450);
    const startX = game.player.x;
    stepMs(game, 400);
    const pulled = Math.abs(game.player.x - startX);
    const maxPull = game.player.moveSpeed * GRAVITY_PLAYER_PULL_RATIO;
    expect(pulled / 0.4).toBeLessThanOrEqual(maxPull + 12);

    pin(game.player, 36, 0);
    const awayStart = game.player.x;
    stepMs(game, 700, { x: 1, y: 0 });
    expect(game.player.x).toBeGreaterThan(awayStart + 20);

    pin(game.player, 48, 0);
    const dashStart = dist(game.player.x, game.player.y, 0, 0);
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);
    stepMs(game, DASH.durationMs);
    expect(dist(game.player.x, game.player.y, 0, 0)).toBeGreaterThan(dashStart);
  });

  it("ne produit aucun NaN à distance nulle et ne pousse pas à travers un obstacle", () => {
    const zeroGame = createGame({ seed: 3108, autoSpawn: false });
    isolate(zeroGame);
    pin(zeroGame.player, 0, 0);
    armWell(zeroGame, 0, 0, 450);
    const hunter = spawnEnemy(zeroGame, "scrapDrone", 0, 0);
    hunter.moveSpeed = 0;
    zeroGame.gems.push({ id: 601, x: 0, y: 0, value: 1, radius: GEM_RADIUS });
    zeroGame.projectiles.push({
      id: 602,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      damage: 4,
      radius: 4,
      lifeMs: 2000,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    stepMs(zeroGame, 200);
    expect(Number.isFinite(zeroGame.player.x)).toBe(true);
    expect(Number.isFinite(zeroGame.player.y)).toBe(true);
    expect(Number.isFinite(hunter.x)).toBe(true);
    expect(Number.isFinite(hunter.y)).toBe(true);
    const gem = zeroGame.gems[0];
    const shot = zeroGame.projectiles[0];
    if (gem) {
      expect(Number.isFinite(gem.x)).toBe(true);
      expect(Number.isFinite(gem.y)).toBe(true);
    }
    if (shot) {
      expect(Number.isFinite(shot.x)).toBe(true);
      expect(Number.isFinite(shot.y)).toBe(true);
      expect(Number.isFinite(shot.vx)).toBe(true);
      expect(Number.isFinite(shot.vy)).toBe(true);
    }

    const wallGame = createGame({ seed: 3109, autoSpawn: false });
    isolate(wallGame);
    wallGame.obstacles.push({
      id: 9401,
      kind: "block",
      x: 0,
      y: 0,
      halfWidth: 28,
      halfHeight: 70,
    });
    pin(wallGame.player, -70, 0);
    armWell(wallGame, 70, 0, 450);
    stepMs(wallGame, 900);
    expect(
      circleHitsAnyObstacle(
        wallGame.obstacles,
        wallGame.player.x,
        wallGame.player.y,
        wallGame.player.radius,
      ),
    ).toBe(false);
    expect(wallGame.player.x).toBeLessThan(0);
    expect(Math.abs(wallGame.player.x)).toBeLessThanOrEqual(ARENA.halfWidth);
    expect(Math.abs(wallGame.player.y)).toBeLessThanOrEqual(ARENA.halfHeight);
  });

  it("déclenche Anomalie gravitationnelle via F2 sans enchaîner l'événement planifié", () => {
    const game = createGame({ seed: 3110, autoSpawn: false });
    isolate(game);
    expect(startDynamicEvent(game, "gravityShift")).toBe(true);
    expect(game.activeEvent?.id).toBe("gravityShift");
    expect(game.gravityWells.length).toBeGreaterThanOrEqual(GRAVITY_WELL_COUNT_MIN);
    expect(game.nextEventMs).toBe(
      Math.max(
        DYNAMIC_EVENT_FIRST_MS,
        game.timeMs + GRAVITY_SHIFT_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
      ),
    );

    game.status = "paused";
    expect(startDynamicEvent(game, "gravityShift")).toBe(false);
    game.status = "playing";
    expect(startDynamicEvent(game, "lightningStorm")).toBe(false);

    const chainGame = createGame({ seed: 3111, autoSpawn: false });
    isolate(chainGame);
    chainGame.timeMs = DYNAMIC_EVENT_FIRST_MS - 800;
    expect(startDynamicEvent(chainGame, "gravityShift")).toBe(true);
    const deferred = chainGame.nextEventMs;
    expect(deferred).toBeGreaterThanOrEqual(
      chainGame.timeMs + GRAVITY_SHIFT_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
    );
    stepMs(chainGame, GRAVITY_SHIFT_DURATION_MS + 80);
    expect(chainGame.activeEvent).toBeNull();
    expect(chainGame.gravityWells).toHaveLength(0);
    expect(chainGame.timeMs).toBeGreaterThan(DYNAMIC_EVENT_FIRST_MS);
    expect(chainGame.nextEventMs).toBe(deferred);
    stepMs(chainGame, 400);
    expect(chainGame.activeEvent).toBeNull();
  });
});
