import { describe, expect, it } from "vitest";
import {
  ARENA,
  ENEMIES,
  FORWARD_SPAWN_CHANCE,
  HUNTER_SPEED_VARIANCE,
  MINI_BOSS_CHARGE_LENGTH,
  MINI_BOSS_ENEMY_ID,
  OBSTACLE_COUNT_MAX,
  OBSTACLE_COUNT_MIN,
  OBSTACLE_MIN_GAP,
  OBSTACLE_SPAWN_CLEAR_RADIUS,
  RUN_DURATION_MS,
  SCRAP_CHEST_COUNT,
  SCRAP_DRONE_ENEMY_ID,
  SPAWN_DIRECTOR,
  temporalSpeedMultiplier,
} from "../src/data";
import { circleHitsAabb } from "../src/engine/collision";
import { FIXED_DT } from "../src/engine/loop";
import {
  aabbGap,
  circleHitsAnyObstacle,
  isClearOfObstacles,
  obstacleClearsOrigin,
  obstacleInsideWallMargin,
  resolveCircleAgainstObstacles,
} from "../src/engine/obstacles";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  spawnMiniBoss,
  stepGame,
} from "../src/engine/simulation";
import { enemyMoveSpeed } from "../src/engine/support";
import { spawnEnemyNearPlayer, tickSpawnDirector } from "../src/engine/spawn";
import type { GameState, ObstacleState, ProjectileState } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function testObstacle(
  x: number,
  y: number,
  halfWidth = 36,
  halfHeight = 28,
): ObstacleState {
  return { id: 91, kind: "block", x, y, halfWidth, halfHeight };
}

function obstacleBox(obstacle: ObstacleState) {
  return {
    minX: obstacle.x - obstacle.halfWidth,
    minY: obstacle.y - obstacle.halfHeight,
    maxX: obstacle.x + obstacle.halfWidth,
    maxY: obstacle.y + obstacle.halfHeight,
  };
}

function playerPenetrates(game: GameState): boolean {
  return circleHitsAnyObstacle(
    game.obstacles,
    game.player.x,
    game.player.y,
    game.player.radius - 0.05,
  );
}

function enemyPenetrates(game: GameState): boolean {
  return game.enemies.some((enemy) =>
    circleHitsAnyObstacle(game.obstacles, enemy.x, enemy.y, enemy.radius - 0.05),
  );
}

function makeShot(
  owner: ProjectileState["owner"],
  x: number,
  y: number,
  vx: number,
  vy: number,
): ProjectileState {
  return {
    id: 80 + Math.round(x + y + vx),
    x,
    y,
    vx,
    vy,
    damage: 8,
    radius: 7,
    lifeMs: 800,
    color: 0xff_ff_ff,
    pierceRemaining: 0,
    hitIds: [],
    owner,
  };
}

describe("obstacles de map", () => {
  it("génère un layout déterministe, dégagé en (0,0) et espacé", () => {
    const first = createGame({ seed: 2601, autoSpawn: false });
    const second = createGame({ seed: 2601, autoSpawn: false });
    const other = createGame({ seed: 2602, autoSpawn: false });

    expect(first.obstacles.length).toBeGreaterThanOrEqual(OBSTACLE_COUNT_MIN);
    expect(first.obstacles.length).toBeLessThanOrEqual(OBSTACLE_COUNT_MAX);
    expect(first.obstacles.some((obstacle) => obstacle.halfWidth >= 40 || obstacle.halfHeight >= 40)).toBe(
      true,
    );
    expect(first.obstacles.filter((obstacle) => obstacle.kind === "wall").length).toBeGreaterThanOrEqual(6);
    expect(first.obstacles).toEqual(second.obstacles);
    expect(first.obstacles).not.toEqual(other.obstacles);

    expect(isClearOfObstacles(first, 0, 0, first.player.radius)).toBe(true);
    expect(Math.hypot(first.player.x, first.player.y)).toBe(0);

    for (const obstacle of first.obstacles) {
      expect(obstacleClearsOrigin(obstacle)).toBe(true);
      expect(obstacleInsideWallMargin(obstacle)).toBe(true);
      const box = obstacleBox(obstacle);
      const closestX = Math.max(box.minX, Math.min(box.maxX, 0));
      const closestY = Math.max(box.minY, Math.min(box.maxY, 0));
      expect(Math.hypot(closestX, closestY)).toBeGreaterThanOrEqual(OBSTACLE_SPAWN_CLEAR_RADIUS);
    }

    for (let i = 0; i < first.obstacles.length; i += 1) {
      const a = first.obstacles[i];
      if (!a) {
        continue;
      }
      for (let j = i + 1; j < first.obstacles.length; j += 1) {
        const b = first.obstacles[j];
        if (!b) {
          continue;
        }
        expect(aabbGap(a, b)).toBeGreaterThanOrEqual(OBSTACLE_MIN_GAP - 0.01);
      }
    }
  });

  it("ne place jamais un coffre ni un spawn dans un obstacle", () => {
    const game = createGame({ seed: 2603, autoSpawn: false });
    expect(game.chests).toHaveLength(SCRAP_CHEST_COUNT);
    for (const chest of game.chests) {
      expect(isClearOfObstacles(game, chest.x, chest.y, chest.radius)).toBe(true);
    }

    for (let i = 0; i < 24; i += 1) {
      const enemy = spawnEnemyNearPlayer(game, SCRAP_DRONE_ENEMY_ID);
      expect(isClearOfObstacles(game, enemy.x, enemy.y, enemy.radius)).toBe(true);
    }
  });

  it("repousse le joueur et les ennemis hors d'un AABB sans pénétrer, avec glissement", () => {
    const game = createGame({ seed: 2604, autoSpawn: false });
    game.weapons = [];
    const wall = testObstacle(90, 0, 28, 70);
    game.obstacles = [wall];
    const box = obstacleBox(wall);

    game.player.x = 40;
    game.player.y = 0;
    for (let i = 0; i < 40; i += 1) {
      stepGame(game, { x: 1, y: 0 }, FIXED_DT);
    }
    expect(playerPenetrates(game)).toBe(false);
    expect(game.player.x + game.player.radius).toBeLessThanOrEqual(box.minX + 0.2);

    const slide = createGame({ seed: 2605, autoSpawn: false });
    slide.weapons = [];
    slide.obstacles = [testObstacle(90, 0, 28, 70)];
    slide.player.x = 48;
    slide.player.y = -8;
    const startY = slide.player.y;
    for (let i = 0; i < 36; i += 1) {
      stepGame(slide, { x: 1, y: 1 }, FIXED_DT);
    }
    expect(playerPenetrates(slide)).toBe(false);
    expect(slide.player.y).toBeGreaterThan(startY + 8);

    const dashGame = createGame({ seed: 2606, autoSpawn: false });
    dashGame.weapons = [];
    dashGame.obstacles = [testObstacle(70, 0, 24, 50)];
    dashGame.player.x = 20;
    dashGame.player.y = 0;
    stepGame(dashGame, { x: 1, y: 0, dash: true }, FIXED_DT);
    for (let i = 0; i < 16; i += 1) {
      stepGame(dashGame, idle(), FIXED_DT);
    }
    expect(playerPenetrates(dashGame)).toBe(false);
    expect(Math.abs(dashGame.player.x)).toBeLessThanOrEqual(ARENA.halfWidth - dashGame.player.radius);

    const hunterGame = createGame({ seed: 2607, autoSpawn: false });
    hunterGame.weapons = [];
    hunterGame.obstacles = [testObstacle(0, 0, 40, 40)];
    hunterGame.player.x = 180;
    hunterGame.player.y = 0;
    const hunter = spawnEnemy(hunterGame, SCRAP_DRONE_ENEMY_ID, -80, 0);
    hunter.moveSpeed = 220;
    for (let i = 0; i < 50; i += 1) {
      survive(hunterGame);
      stepGame(hunterGame, idle(), FIXED_DT);
    }
    expect(enemyPenetrates(hunterGame)).toBe(false);

    const resolved = { x: 90, y: 0, radius: 14 };
    resolveCircleAgainstObstacles(resolved, [wall]);
    expect(circleHitsAabb(resolved.x, resolved.y, resolved.radius - 0.05, box.minX, box.minY, box.maxX, box.maxY)).toBe(
      false,
    );
  });

  it("arrête la charge du Broyeur contre un obstacle", () => {
    const game = createGame({ seed: 2608, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.obstacles = [testObstacle(40, 0, 22, 48)];
    const boss = spawnMiniBoss(game, 180, 0);
    expect(boss).not.toBeNull();
    if (!boss || !game.miniBoss) {
      return;
    }
    boss.moveSpeed = 0;
    game.miniBoss.phase = "charge";
    game.miniBoss.chargeDirX = -1;
    game.miniBoss.chargeDirY = 0;
    game.miniBoss.chargeOriginX = boss.x;
    game.miniBoss.chargeOriginY = boss.y;
    game.miniBoss.chargeLength = MINI_BOSS_CHARGE_LENGTH;
    game.miniBoss.chargeTraveled = 0;
    game.player.x = -220;
    game.player.y = 0;

    for (let i = 0; i < 80; i += 1) {
      survive(game);
      stepGame(game, idle(), FIXED_DT);
      if (game.miniBoss?.phase !== "charge") {
        break;
      }
    }

    expect(game.miniBoss?.phase).not.toBe("charge");
    expect(circleHitsAnyObstacle(game.obstacles, boss.x, boss.y, boss.radius - 0.05)).toBe(false);
    expect(boss.x).toBeGreaterThan(40);
  });

  it("détruit les projectiles joueur, Tireur, Broyeur et Noyau Oméga au contact d'un obstacle", () => {
    const game = createGame({ seed: 2609, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.obstacles = [testObstacle(80, 0, 20, 40)];
    game.player.x = 0;
    game.player.y = 180;

    game.projectiles = [
      makeShot("player", 40, 0, 240, 0),
      makeShot("enemy", 40, 8, 240, 0),
      makeShot("enemy", 40, -8, 240, 0),
      makeShot("enemy", 40, 16, 240, 0),
    ];

    stepGame(game, idle(), 0.2);
    expect(game.projectiles).toHaveLength(0);

    const shooterGame = createGame({ seed: 2612, autoSpawn: false });
    survive(shooterGame);
    shooterGame.weapons = [];
    shooterGame.obstacles = [testObstacle(90, 0, 18, 36)];
    shooterGame.player.x = 200;
    shooterGame.player.y = 0;
    const shooter = spawnEnemy(shooterGame, "shooter", 20, 0);
    shooter.fireCooldownMs = 0;
    shooter.telegraphMs = 1;
    shooterGame.projectiles = [];
    stepGame(shooterGame, idle(), FIXED_DT);
    expect(shooterGame.projectiles.some((shot) => shot.owner === "enemy")).toBe(true);
    for (let i = 0; i < 40; i += 1) {
      survive(shooterGame);
      stepGame(shooterGame, idle(), FIXED_DT);
    }
    expect(
      shooterGame.projectiles.some(
        (shot) => shot.owner === "enemy" && shot.x > 70 && shot.x < 120 && Math.abs(shot.y) < 40,
      ),
    ).toBe(false);

    const miniGame = createGame({ seed: 2613, autoSpawn: false });
    survive(miniGame);
    miniGame.weapons = [];
    miniGame.obstacles = [testObstacle(70, 0, 18, 50)];
    miniGame.player.x = 220;
    miniGame.player.y = 0;
    const mini = spawnMiniBoss(miniGame, -40, 0);
    expect(mini?.defId).toBe(MINI_BOSS_ENEMY_ID);
    if (miniGame.miniBoss) {
      miniGame.miniBoss.phase = "recover";
      miniGame.miniBoss.phaseMs = 0;
    }
    stepGame(miniGame, idle(), FIXED_DT);
    expect(miniGame.projectiles.length).toBeGreaterThan(0);
    for (let i = 0; i < 50; i += 1) {
      survive(miniGame);
      stepGame(miniGame, idle(), FIXED_DT);
    }
    expect(
      miniGame.projectiles.some((shot) => shot.x > 50 && shot.x < 100 && Math.abs(shot.y) < 55),
    ).toBe(false);

    const omegaGame = createGame({ seed: 2614, autoSpawn: false });
    survive(omegaGame);
    omegaGame.weapons = [];
    omegaGame.obstacles = [testObstacle(80, 0, 18, 50)];
    omegaGame.player.x = 240;
    omegaGame.player.y = 0;
    const omega = spawnBigBoss(omegaGame, -80, 0);
    expect(omega).not.toBeNull();
    if (omegaGame.bigBoss) {
      omegaGame.bigBoss.phase = "spiral";
      omegaGame.bigBoss.phaseMs = 400;
      omegaGame.bigBoss.spiralShotMs = 0;
      omegaGame.bigBoss.spiralAngle = 0;
    }
    stepGame(omegaGame, idle(), FIXED_DT);
    expect(omegaGame.projectiles.length).toBeGreaterThan(0);
    for (let i = 0; i < 50; i += 1) {
      survive(omegaGame);
      stepGame(omegaGame, idle(), FIXED_DT);
    }
    expect(
      omegaGame.projectiles.some((shot) => shot.x > 60 && shot.x < 110 && Math.abs(shot.y) < 55),
    ).toBe(false);
    expect(ENEMIES.shooter?.ranged).toBeDefined();
  });

  it("biaise une partie des spawns devant la marche, scale la vitesse et varie les Chasseurs", () => {
    expect(FORWARD_SPAWN_CHANCE).toBeGreaterThanOrEqual(0.35);
    expect(FORWARD_SPAWN_CHANCE).toBeLessThanOrEqual(0.4);
    expect(temporalSpeedMultiplier(0)).toBe(1);
    expect(temporalSpeedMultiplier(RUN_DURATION_MS)).toBeCloseTo(1.22);
    expect(temporalSpeedMultiplier(RUN_DURATION_MS / 2)).toBeCloseTo(1.11);

    const speeds = new Set<number>();
    for (let seed = 1; seed <= 18; seed += 1) {
      const game = createGame({ seed: 2700 + seed, autoSpawn: false });
      const hunter = spawnEnemy(game, SCRAP_DRONE_ENEMY_ID, 240, 40);
      const base = ENEMIES.scrapDrone?.moveSpeed ?? 72;
      expect(hunter.moveSpeed).toBeGreaterThanOrEqual(base * (1 - HUNTER_SPEED_VARIANCE) - 1e-6);
      expect(hunter.moveSpeed).toBeLessThanOrEqual(base * (1 + HUNTER_SPEED_VARIANCE) + 1e-6);
      speeds.add(Number(hunter.moveSpeed.toFixed(4)));
    }
    expect(speeds.size).toBeGreaterThan(3);

    const early = createGame({ seed: 2610, autoSpawn: false });
    const late = createGame({ seed: 2610, autoSpawn: false });
    late.timeMs = RUN_DURATION_MS;
    const earlyHunter = spawnEnemy(early, SCRAP_DRONE_ENEMY_ID, 260, 0);
    const lateHunter = spawnEnemy(late, SCRAP_DRONE_ENEMY_ID, 260, 0);
    lateHunter.moveSpeed = earlyHunter.moveSpeed;
    expect(enemyMoveSpeed(early, earlyHunter)).toBeCloseTo(earlyHunter.moveSpeed);
    expect(enemyMoveSpeed(late, lateHunter)).toBeCloseTo(lateHunter.moveSpeed * 1.22);
    expect(enemyMoveSpeed(late, lateHunter)).toBeLessThan(late.player.moveSpeed);

    const walker = createGame({ seed: 2611, autoSpawn: false });
    survive(walker);
    walker.player.lastMoveX = 1;
    walker.player.lastMoveY = 0;
    walker.spawnBudget = 40;
    walker.specialistBudget = 0;
    walker.nextFormationMs = 999_000;
    walker.nextEliteMs = 999_000;
    const director = {
      ...SPAWN_DIRECTOR,
      startingBudget: 40,
      maxBankedBudget: 40,
      budgetPerSecondStart: 30,
      budgetPerSecondEnd: 30,
      budgetCurve: [],
      formationFirstMs: 999_000,
    };
    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(walker, FIXED_DT, director);
    }
    expect(walker.enemies.length).toBeGreaterThan(8);
    let forward = 0;
    for (const enemy of walker.enemies) {
      const dx = enemy.x - walker.player.x;
      const dy = enemy.y - walker.player.y;
      if (dx > 0 && Math.abs(Math.atan2(dy, dx)) <= 0.7) {
        forward += 1;
      }
      expect(isClearOfObstacles(walker, enemy.x, enemy.y, enemy.radius)).toBe(true);
    }
    expect(forward / walker.enemies.length).toBeGreaterThan(0.28);
  });
});
