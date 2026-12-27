import { describe, expect, it } from "vitest";
import {
  ARENA,
  BIG_BOSS_ENEMY_ID,
  BIG_BOSS_LASER_LENGTH,
  BIG_BOSS_LASER_SPIN_MS,
  BIG_BOSS_LASER_TELEGRAPH_MS,
  BIG_BOSS_MASTERY_XP,
  BIG_BOSS_MAX_HP,
  BIG_BOSS_NAME,
  BIG_BOSS_ORBITAL_COUNT,
  BIG_BOSS_ORBITAL_COUNT_PHASE2,
  BIG_BOSS_ORBITAL_RADIUS,
  BIG_BOSS_ORBITAL_TELEGRAPH_MS,
  BIG_BOSS_PROJECTILE_LIFETIME,
  BIG_BOSS_PROJECTILE_SPEED,
  BIG_BOSS_RADIUS,
  BIG_BOSS_SCRAP_PACKETS,
  BIG_BOSS_SCRAPS_PER_PACKET,
  BIG_BOSS_SPIRAL_MS,
  BIG_BOSS_TIME_MS,
  BIG_BOSS_TOAST,
  BIG_BOSS_XP,
  ENEMIES,
  GEM_RADIUS,
  MAX_ENEMIES,
  MAX_ENEMY_RADIUS,
  MINI_BOSS_ENEMY_ID,
  MINI_BOSS_TIME_MS,
  RUN_DURATION_MS,
  SCRAP_DRONE_ENEMY_ID,
  SCRAP_RADIUS,
  SPAWN_DIRECTOR,
  bigBossArenaTravelPx,
  masteryXpForEnemy,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import {
  bigBossLaserBeams,
  createGame,
  livingBigBoss,
  livingMiniBoss,
  skipRunTime,
  spawnBigBoss,
  spawnBigBossNearPlayer,
  spawnEnemy,
  spawnMiniBoss,
  spawnMiniBossNearPlayer,
  stepGame,
} from "../src/engine/simulation";
import { maybeSpawnBigBoss } from "../src/engine/spawn";
import { maxAliveEnemyRadius } from "../src/engine/spatial";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false };
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function isolate(game: GameState): void {
  survive(game);
  game.weapons = [];
  game.autoSpawn = true;
  game.spawnBudget = 0;
  game.specialistBudget = 0;
  game.pendingSpawnId = null;
  game.nextFormationMs = 999_000;
  game.nextEliteMs = 999_000;
}

function livingOmegas(game: GameState) {
  return game.enemies.filter((enemy) => enemy.defId === BIG_BOSS_ENEMY_ID && enemy.hp > 0);
}

function stepUntil(game: GameState, predicate: () => boolean, maxSteps: number): boolean {
  for (let i = 0; i < maxSteps; i += 1) {
    if (predicate()) {
      return true;
    }
    survive(game);
    stepGame(game, idle(), FIXED_DT);
  }
  return predicate();
}

function placeBoss(game: GameState, x: number, y: number) {
  const boss = spawnBigBoss(game, x, y);
  expect(boss).not.toBeNull();
  if (!boss) {
    throw new Error("Noyau Oméga manquant");
  }
  return boss;
}

function fillArena(game: GameState): void {
  while (game.enemies.length < MAX_ENEMIES) {
    spawnEnemy(game, SCRAP_DRONE_ENEMY_ID, 420, 180);
  }
}

describe("Gros Boss Noyau Oméga", () => {
  it("définit un Noyau Oméga hors budget, jamais Élite, plus large que le Broyeur", () => {
    const def = ENEMIES[BIG_BOSS_ENEMY_ID];
    expect(def?.name).toBe(BIG_BOSS_NAME);
    expect(def?.canBeElite).toBe(false);
    expect(def?.behavior).toBe("boss");
    expect(def?.shape).toBe("omega");
    expect(def?.radius).toBe(BIG_BOSS_RADIUS);
    expect(def?.maxHp).toBe(BIG_BOSS_MAX_HP);
    expect(SPAWN_DIRECTOR.types.some((entry) => entry.enemyId === BIG_BOSS_ENEMY_ID)).toBe(false);
    expect(MAX_ENEMY_RADIUS).toBeGreaterThanOrEqual(BIG_BOSS_RADIUS);
    expect(BIG_BOSS_RADIUS).toBeGreaterThan(ENEMIES[MINI_BOSS_ENEMY_ID]?.radius ?? 0);
    expect(masteryXpForEnemy(BIG_BOSS_ENEMY_ID)).toBe(BIG_BOSS_MASTERY_XP);
    expect(BIG_BOSS_TIME_MS).toBe(RUN_DURATION_MS);
  });

  it("spawn une seule fois à 20:00, sans victoire tant que le Noyau Oméga vit", () => {
    const before = createGame({ seed: 2401, autoSpawn: true });
    isolate(before);
    before.timeMs = BIG_BOSS_TIME_MS - 20;
    stepGame(before, idle(), FIXED_DT);
    expect(livingOmegas(before)).toHaveLength(0);
    expect(before.bigBossSpawned).toBe(false);
    expect(before.status).toBe("playing");

    const game = createGame({ seed: 2402, autoSpawn: true });
    isolate(game);
    const massBudget = game.spawnBudget;
    const specialistBudget = game.specialistBudget;
    game.timeMs = BIG_BOSS_TIME_MS;
    stepGame(game, idle(), FIXED_DT);
    const spawned = livingOmegas(game);
    expect(spawned).toHaveLength(1);
    expect(game.bigBossSpawned).toBe(true);
    expect(spawned[0]?.isElite).toBe(false);
    expect(spawned[0]?.radius).toBe(BIG_BOSS_RADIUS);
    expect(game.status).toBe("playing");
    expect(game.spawnBudget).toBeGreaterThanOrEqual(massBudget);
    expect(game.specialistBudget).toBeGreaterThanOrEqual(specialistBudget);

    stepGame(game, idle(), FIXED_DT);
    expect(livingOmegas(game)).toHaveLength(1);
    expect(maybeSpawnBigBoss(game)).toBe(false);
    expect(game.status).toBe("playing");
  });

  it("déclenche la victoire à la mort du Noyau Oméga même si d'autres ennemis vivent", () => {
    const game = createGame({ seed: 2403, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.timeMs = RUN_DURATION_MS;
    stepGame(game, idle(), FIXED_DT);
    const boss = livingBigBoss(game);
    expect(boss).not.toBeNull();
    spawnMiniBoss(game, 280, 0);
    expect(livingMiniBoss(game)).not.toBeNull();
    if (!boss) {
      return;
    }
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("victory");
    expect(livingMiniBoss(game)).not.toBeNull();
    expect(game.toasts.some((toast) => toast.text === BIG_BOSS_TOAST)).toBe(true);
  });

  it("laisse le Broyeur et le Noyau Oméga coexister si le mini-boss n'a pas été tué avant 20:00", () => {
    const game = createGame({ seed: 2404, autoSpawn: true });
    isolate(game);
    game.timeMs = MINI_BOSS_TIME_MS;
    stepGame(game, idle(), FIXED_DT);
    const mini = livingMiniBoss(game);
    expect(mini).not.toBeNull();
    if (!mini) {
      return;
    }
    mini.hp = mini.maxHp;
    game.timeMs = RUN_DURATION_MS - 1;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("playing");
    expect(livingMiniBoss(game)?.id).toBe(mini.id);
    expect(livingBigBoss(game)).not.toBeNull();
    expect(livingOmegas(game)).toHaveLength(1);
  });

  it("fait apparaître le Noyau Oméga à 20:00 même si le Broyeur vit et que l'arène est saturée", () => {
    const game = createGame({ seed: 2414, autoSpawn: true });
    isolate(game);
    spawnMiniBoss(game, 280, 0);
    expect(livingMiniBoss(game)).not.toBeNull();
    fillArena(game);
    expect(game.enemies.length).toBeGreaterThanOrEqual(MAX_ENEMIES);
    game.timeMs = RUN_DURATION_MS - 1;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("playing");
    expect(livingMiniBoss(game)).not.toBeNull();
    expect(livingBigBoss(game)).not.toBeNull();
    expect(livingOmegas(game)).toHaveLength(1);
    expect(game.enemies.length).toBeGreaterThan(MAX_ENEMIES);
  });

  it("fait apparaître le Noyau Oméga au skip 20:00 si le Broyeur vit encore", () => {
    const game = createGame({ seed: 2415, autoSpawn: true });
    isolate(game);
    spawnMiniBossNearPlayer(game);
    fillArena(game);
    game.timeMs = RUN_DURATION_MS - 1000;
    expect(skipRunTime(game)).toBe(true);
    expect(game.timeMs).toBe(RUN_DURATION_MS);
    expect(livingMiniBoss(game)).not.toBeNull();
    expect(livingBigBoss(game)).not.toBeNull();
    expect(game.status).toBe("playing");
  });

  it("spawn le Gros Boss via l'outil dev même si le Broyeur est déjà présent", () => {
    const game = createGame({ seed: 2416, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    const mini = spawnMiniBossNearPlayer(game);
    expect(mini).not.toBeNull();
    fillArena(game);
    const spawned = spawnBigBossNearPlayer(game);
    expect(spawned).not.toBeNull();
    expect(livingMiniBoss(game)?.id).toBe(mini?.id);
    expect(livingBigBoss(game)?.id).toBe(spawned?.id);
    expect(livingOmegas(game)).toHaveLength(1);
    expect(game.enemies.filter((enemy) => enemy.defId === MINI_BOSS_ENEMY_ID && enemy.hp > 0)).toHaveLength(1);
  });

  it("télégraphie une croix laser de longueur fixe, indépendante de la distance du joueur", () => {
    const game = createGame({ seed: 2405, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.player.x = 0;
    game.player.y = 0;
    const boss = placeBoss(game, 260, 0);
    boss.moveSpeed = 0;
    if (game.bigBoss) {
      game.bigBoss.phase = "laserTelegraph";
      game.bigBoss.phaseMs = BIG_BOSS_LASER_TELEGRAPH_MS;
      game.bigBoss.laserAngle = 0;
    }

    const farBeams = bigBossLaserBeams(boss, 0);
    expect(farBeams).toHaveLength(4);
    for (const beam of farBeams) {
      expect(beam.length).toBe(BIG_BOSS_LASER_LENGTH);
      expect(Math.hypot(beam.x2 - beam.x1, beam.y2 - beam.y1)).toBeCloseTo(BIG_BOSS_LASER_LENGTH, 5);
    }

    game.player.x = boss.x - 30;
    const closeBeams = bigBossLaserBeams(boss, game.bigBoss?.laserAngle ?? 0);
    for (const beam of closeBeams) {
      expect(Math.hypot(beam.x2 - beam.x1, beam.y2 - beam.y1)).toBeCloseTo(BIG_BOSS_LASER_LENGTH, 5);
    }

    const startAngle = game.bigBoss?.laserAngle ?? 0;
    const spun = stepUntil(
      game,
      () => game.bigBoss?.phase === "laserSpin",
      Math.ceil(BIG_BOSS_LASER_TELEGRAPH_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(spun).toBe(true);
    stepUntil(
      game,
      () => (game.bigBoss?.laserAngle ?? startAngle) > startAngle + 0.2,
      Math.ceil(BIG_BOSS_LASER_SPIN_MS / (FIXED_DT * 1000)),
    );
    expect(game.bigBoss?.laserAngle ?? 0).toBeGreaterThan(startAngle + 0.2);
  });

  it("tire une spirale dont les projectiles traversent l'arène jusqu'aux limites", () => {
    expect(BIG_BOSS_PROJECTILE_LIFETIME * BIG_BOSS_PROJECTILE_SPEED).toBeGreaterThanOrEqual(
      bigBossArenaTravelPx(),
    );

    const game = createGame({ seed: 2406, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.invincible = true;
    game.player.x = 0;
    game.player.y = -420;
    const boss = placeBoss(game, 0, 0);
    boss.moveSpeed = 0;
    if (game.bigBoss) {
      game.bigBoss.phase = "spiral";
      game.bigBoss.phaseMs = BIG_BOSS_SPIRAL_MS;
      game.bigBoss.spiralAngle = 0;
      game.bigBoss.spiralShotMs = 0;
    }

    stepGame(game, idle(), FIXED_DT);
    const shot = game.projectiles.find((entry) => entry.owner === "enemy" && entry.vx > 0 && Math.abs(entry.vy) < 1);
    expect(shot).toBeDefined();
    if (!shot) {
      return;
    }
    const shotId = shot.id;
    const startX = shot.x;

    const survivedMid = stepUntil(game, () => game.timeMs >= 2800, 220);
    expect(survivedMid).toBe(true);
    const midFlight = game.projectiles.find((entry) => entry.id === shotId);
    expect(midFlight).toBeDefined();
    expect((midFlight?.x ?? 0) - startX).toBeGreaterThan(180);
    expect(Math.abs(midFlight?.x ?? 0)).toBeLessThan(ARENA.halfWidth);

    let lastX = midFlight?.x ?? startX;
    const reachedEdge = stepUntil(
      game,
      () => {
        const live = game.projectiles.find((entry) => entry.id === shotId);
        if (live) {
          lastX = live.x;
          return false;
        }
        return lastX >= ARENA.halfWidth;
      },
      1800,
    );
    expect(reachedEdge).toBe(true);
    expect(lastX).toBeGreaterThanOrEqual(ARENA.halfWidth);
  });

  it("marque des frappes orbitales télégraphiées et clampées à l'arène, puis passe en Phase 2", () => {
    const game = createGame({ seed: 2407, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.player.x = ARENA.halfWidth - game.player.radius;
    game.player.y = 0;
    const boss = placeBoss(game, ARENA.halfWidth - BIG_BOSS_RADIUS - 80, 0);
    boss.moveSpeed = 0;
    if (game.bigBoss) {
      game.bigBoss.phase = "chase";
      game.bigBoss.phaseMs = 0;
      game.bigBoss.nextAttack = "orbital";
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.orbitalStrikes.length).toBe(BIG_BOSS_ORBITAL_COUNT);
    for (const strike of game.orbitalStrikes) {
      expect(strike.phase).toBe("telegraph");
      expect(strike.remainingMs).toBeGreaterThan(BIG_BOSS_ORBITAL_TELEGRAPH_MS * 0.5);
      expect(Math.abs(strike.x)).toBeLessThanOrEqual(ARENA.halfWidth - BIG_BOSS_ORBITAL_RADIUS + 0.01);
      expect(Math.abs(strike.y)).toBeLessThanOrEqual(ARENA.halfHeight - BIG_BOSS_ORBITAL_RADIUS + 0.01);
    }

    const detonated = stepUntil(
      game,
      () => game.orbitalStrikes.some((strike) => strike.phase === "blast"),
      Math.ceil(BIG_BOSS_ORBITAL_TELEGRAPH_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(detonated).toBe(true);

    boss.hp = boss.maxHp * 0.49;
    game.orbitalStrikes = [];
    if (game.bigBoss) {
      game.bigBoss.phase = "chase";
      game.bigBoss.phaseMs = 0;
      game.bigBoss.nextAttack = "orbital";
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.bigBoss?.phase2).toBe(true);
    expect(game.orbitalStrikes.length).toBe(BIG_BOSS_ORBITAL_COUNT_PHASE2);
  });

  it("respecte le Dash et F1 pendant les lasers, la spirale et les frappes orbitales", () => {
    const laserGame = createGame({ seed: 2408, autoSpawn: false });
    isolate(laserGame);
    laserGame.autoSpawn = false;
    const laserBoss = placeBoss(laserGame, 0, 0);
    laserBoss.moveSpeed = 0;
    laserGame.player.x = 80;
    laserGame.player.y = 0;
    if (laserGame.bigBoss) {
      laserGame.bigBoss.phase = "laserSpin";
      laserGame.bigBoss.phaseMs = BIG_BOSS_LASER_SPIN_MS;
      laserGame.bigBoss.laserAngle = 0;
      laserGame.bigBoss.laserHitCooldownMs = 0;
    }
    const laserHp = laserGame.player.hp;
    laserGame.player.dashing = true;
    laserGame.player.dashMs = 180;
    stepGame(laserGame, idle(), FIXED_DT);
    expect(laserGame.player.hp).toBe(laserHp);

    const f1Game = createGame({ seed: 2409, autoSpawn: false });
    isolate(f1Game);
    f1Game.autoSpawn = false;
    f1Game.invincible = true;
    const f1Boss = placeBoss(f1Game, 0, 0);
    f1Boss.moveSpeed = 0;
    f1Game.player.x = 80;
    f1Game.player.y = 0;
    if (f1Game.bigBoss) {
      f1Game.bigBoss.phase = "laserSpin";
      f1Game.bigBoss.phaseMs = BIG_BOSS_LASER_SPIN_MS;
      f1Game.bigBoss.laserAngle = 0;
    }
    const f1Hp = f1Game.player.hp;
    stepGame(f1Game, idle(), FIXED_DT);
    expect(f1Game.player.hp).toBe(f1Hp);

    const orbitGame = createGame({ seed: 2410, autoSpawn: false });
    isolate(orbitGame);
    orbitGame.autoSpawn = false;
    orbitGame.invincible = true;
    const orbitBoss = placeBoss(orbitGame, 240, 0);
    orbitBoss.moveSpeed = 0;
    orbitGame.player.x = 0;
    orbitGame.player.y = 0;
    orbitGame.orbitalStrikes.push({
      id: 77,
      x: 0,
      y: 0,
      radius: BIG_BOSS_ORBITAL_RADIUS,
      phase: "telegraph",
      remainingMs: 1,
      telegraphMaxMs: BIG_BOSS_ORBITAL_TELEGRAPH_MS,
      damage: 22,
    });
    const orbitHp = orbitGame.player.hp;
    stepGame(orbitGame, idle(), FIXED_DT);
    expect(orbitGame.player.hp).toBe(orbitHp);
  });

  it("récompense la mort avec XP de run, maîtrise, Scraps décalés et toast", () => {
    const game = createGame({ seed: 2411, autoSpawn: false });
    survive(game);
    const boss = placeBoss(game, 220, 0);
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.kills).toBe(1);
    expect(livingBigBoss(game)).toBeNull();
    expect(game.bigBoss).toBeNull();
    expect(game.status).toBe("victory");
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(BIG_BOSS_XP);
    expect(game.masteryXpGained.pulse).toBe(BIG_BOSS_MASTERY_XP);
    expect(game.chassisMasteryXpGained).toBe(BIG_BOSS_MASTERY_XP);
    expect(game.scrapDrops).toHaveLength(BIG_BOSS_SCRAP_PACKETS);
    expect(game.scrapDrops.every((scrap) => scrap.value === BIG_BOSS_SCRAPS_PER_PACKET)).toBe(true);
    const gem = game.gems[0];
    expect(gem).toBeDefined();
    if (!gem) {
      return;
    }
    for (const scrap of game.scrapDrops) {
      const dist = Math.hypot(scrap.x - gem.x, scrap.y - gem.y);
      expect(dist).toBeGreaterThanOrEqual(GEM_RADIUS + SCRAP_RADIUS);
    }
    expect(game.toasts.some((toast) => toast.text === BIG_BOSS_TOAST)).toBe(true);
    expect(maxAliveEnemyRadius(game.enemies)).toBeLessThan(BIG_BOSS_RADIUS);
  });

  it("expose le spawn dev du Gros Boss et met à jour le rayon max vivant", () => {
    const game = createGame({ seed: 2412, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    expect(game.bigBossSpawned).toBe(false);
    expect(maxAliveEnemyRadius(game.enemies)).toBeLessThan(BIG_BOSS_RADIUS);
    const spawned = spawnBigBossNearPlayer(game);
    expect(spawned).not.toBeNull();
    expect(game.bigBossSpawned).toBe(true);
    expect(livingOmegas(game)).toHaveLength(1);
    expect(maxAliveEnemyRadius(game.enemies)).toBe(BIG_BOSS_RADIUS);
    const again = spawnBigBossNearPlayer(game);
    expect(again?.id).toBe(spawned?.id);
    expect(livingOmegas(game)).toHaveLength(1);
  });
});
