import { describe, expect, it } from "vitest";
import {
  ARENA,
  DEV_MINI_BOSS_NEAR_MS,
  ENEMIES,
  GEM_RADIUS,
  MAX_ENEMY_RADIUS,
  MINI_BOSS_CHARGE_AIM_MS,
  MINI_BOSS_CHARGE_LENGTH,
  MINI_BOSS_CHARGE_LOCK_MS,
  MINI_BOSS_CHASE_MS,
  MINI_BOSS_ENEMY_ID,
  MINI_BOSS_MASTERY_XP,
  MINI_BOSS_MAX_HP,
  MINI_BOSS_NAME,
  MINI_BOSS_PROJECTILE_LIFETIME,
  MINI_BOSS_PROJECTILE_SPEED,
  MINI_BOSS_RADIUS,
  MINI_BOSS_SCRAP_PACKETS,
  MINI_BOSS_SCRAPS_PER_PACKET,
  MINI_BOSS_TIME_MS,
  MINI_BOSS_TOAST,
  MINI_BOSS_VOLLEY_COUNT,
  MINI_BOSS_XP,
  RUN_DURATION_MS,
  SCRAP_RADIUS,
  SPAWN_DIRECTOR,
  masteryXpForEnemy,
  miniBossArenaTravelPx,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import {
  createGame,
  jumpRunTimeToMiniBossNear,
  livingMiniBoss,
  miniBossChargeCorridor,
  spawnMiniBoss,
  spawnMiniBossNearPlayer,
  stepGame,
} from "../src/engine/simulation";
import { maybeSpawnMiniBoss } from "../src/engine/spawn";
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

function livingBosses(game: GameState) {
  return game.enemies.filter((enemy) => enemy.defId === MINI_BOSS_ENEMY_ID && enemy.hp > 0);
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
  const boss = spawnMiniBoss(game, x, y);
  expect(boss).not.toBeNull();
  if (!boss) {
    throw new Error("Broyeur manquant");
  }
  return boss;
}

describe("Mini-boss Broyeur", () => {
  it("définit un Broyeur hors budget, jamais Élite, avec un rayon généreux", () => {
    const def = ENEMIES[MINI_BOSS_ENEMY_ID];
    expect(def?.name).toBe(MINI_BOSS_NAME);
    expect(def?.canBeElite).toBe(false);
    expect(def?.behavior).toBe("miniboss");
    expect(def?.shape).toBe("crusher");
    expect(def?.radius).toBe(MINI_BOSS_RADIUS);
    expect(def?.maxHp).toBe(MINI_BOSS_MAX_HP);
    expect(SPAWN_DIRECTOR.types.some((entry) => entry.enemyId === MINI_BOSS_ENEMY_ID)).toBe(false);
    expect(MAX_ENEMY_RADIUS).toBeGreaterThanOrEqual(MINI_BOSS_RADIUS);
    expect(masteryXpForEnemy(MINI_BOSS_ENEMY_ID)).toBe(MINI_BOSS_MASTERY_XP);
    expect(MINI_BOSS_TIME_MS).toBe(600_000);
  });

  it("spawn une seule fois à 10:00, sans consommer le budget de spawn", () => {
    const before = createGame({ seed: 2201, autoSpawn: true });
    isolate(before);
    before.timeMs = MINI_BOSS_TIME_MS - 20;
    stepGame(before, idle(), FIXED_DT);
    expect(livingBosses(before)).toHaveLength(0);
    expect(before.miniBossSpawned).toBe(false);

    const game = createGame({ seed: 2202, autoSpawn: true });
    isolate(game);
    const massBudget = game.spawnBudget;
    const specialistBudget = game.specialistBudget;
    game.timeMs = MINI_BOSS_TIME_MS;
    stepGame(game, idle(), FIXED_DT);
    const spawned = livingBosses(game);
    expect(spawned).toHaveLength(1);
    expect(game.miniBossSpawned).toBe(true);
    expect(spawned[0]?.isElite).toBe(false);
    expect(spawned[0]?.radius).toBe(MINI_BOSS_RADIUS);
    expect(game.spawnBudget).toBeGreaterThanOrEqual(massBudget);
    expect(game.specialistBudget).toBeGreaterThanOrEqual(specialistBudget);
    const dist = Math.hypot((spawned[0]?.x ?? 0) - game.player.x, (spawned[0]?.y ?? 0) - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(game.player.radius + MINI_BOSS_RADIUS + 72 - 0.01);

    stepGame(game, idle(), FIXED_DT);
    expect(livingBosses(game)).toHaveLength(1);
    expect(maybeSpawnMiniBoss(game)).toBe(false);
  });

  it("laisse le Broyeur sur la map jusqu'à 20:00 s'il n'est pas tué", () => {
    const game = createGame({ seed: 2203, autoSpawn: true });
    isolate(game);
    game.timeMs = MINI_BOSS_TIME_MS;
    stepGame(game, idle(), FIXED_DT);
    const boss = livingMiniBoss(game);
    expect(boss).not.toBeNull();
    if (!boss) {
      return;
    }
    boss.hp = boss.maxHp;
    game.timeMs = RUN_DURATION_MS - 2000;
    stepGame(game, idle(), FIXED_DT);
    expect(livingMiniBoss(game)?.id).toBe(boss.id);
    expect(game.status).toBe("playing");

    game.timeMs = RUN_DURATION_MS - 1;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("playing");
    expect(game.enemies.some((enemy) => enemy.id === boss.id)).toBe(true);
    expect(game.bigBossSpawned).toBe(true);
  });

  it("télégraphie un couloir de longueur fixe, le verrouille, puis charge en clampant l'arène", () => {
    const game = createGame({ seed: 2204, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.player.x = 0;
    game.player.y = 0;
    const boss = placeBoss(game, 260, 0);
    boss.moveSpeed = 0;

    const reachedAim = stepUntil(
      game,
      () => game.miniBoss?.phase === "chargeAim",
      Math.ceil(MINI_BOSS_CHASE_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(reachedAim).toBe(true);
    const aim = game.miniBoss;
    expect(aim).not.toBeNull();
    if (!aim) {
      return;
    }
    const farCorridor = miniBossChargeCorridor(boss.x, boss.y, aim.chargeDirX, aim.chargeDirY, boss.radius);
    expect(farCorridor.length).toBeCloseTo(MINI_BOSS_CHARGE_LENGTH, 5);
    expect(farCorridor.halfWidth).toBe(boss.radius);

    game.player.x = boss.x - 40;
    const stillAim = game.miniBoss;
    expect(stillAim?.phase).toBe("chargeAim");
    const closeCorridor = miniBossChargeCorridor(
      boss.x,
      boss.y,
      stillAim?.chargeDirX ?? 1,
      stillAim?.chargeDirY ?? 0,
      boss.radius,
    );
    expect(closeCorridor.length).toBeCloseTo(MINI_BOSS_CHARGE_LENGTH, 5);

    const reachedLock = stepUntil(
      game,
      () => game.miniBoss?.phase === "chargeLock",
      Math.ceil(MINI_BOSS_CHARGE_AIM_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(reachedLock).toBe(true);
    const lockedDirX = game.miniBoss?.chargeDirX ?? 0;
    const lockedDirY = game.miniBoss?.chargeDirY ?? 0;
    const lockedLength = game.miniBoss?.chargeLength ?? 0;
    expect(lockedLength).toBeCloseTo(MINI_BOSS_CHARGE_LENGTH, 5);
    game.player.x = boss.x;
    game.player.y = boss.y + 180;
    stepGame(game, idle(), FIXED_DT);
    expect(game.miniBoss?.phase).toBe("chargeLock");
    expect(game.miniBoss?.chargeDirX).toBeCloseTo(lockedDirX, 5);
    expect(game.miniBoss?.chargeDirY).toBeCloseTo(lockedDirY, 5);

    const originX = boss.x;
    const originY = boss.y;
    const reachedCharge = stepUntil(
      game,
      () => game.miniBoss?.phase === "charge" || game.miniBoss?.phase === "recover",
      Math.ceil(MINI_BOSS_CHARGE_LOCK_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(reachedCharge).toBe(true);
    const finishedCharge = stepUntil(
      game,
      () => game.miniBoss?.phase === "recover" || game.miniBoss?.phase === "volley",
      90,
    );
    expect(finishedCharge).toBe(true);
    const traveled = Math.hypot(boss.x - originX, boss.y - originY);
    expect(traveled).toBeGreaterThan(MINI_BOSS_CHARGE_LENGTH - 8);
    expect(traveled).toBeLessThanOrEqual(MINI_BOSS_CHARGE_LENGTH + 1);
    const along =
      (boss.x - originX) * lockedDirX + (boss.y - originY) * lockedDirY;
    expect(along).toBeGreaterThan(MINI_BOSS_CHARGE_LENGTH - 8);

    const wall = createGame({ seed: 2205, autoSpawn: false });
    isolate(wall);
    wall.autoSpawn = false;
    wall.player.x = ARENA.halfWidth - wall.player.radius;
    wall.player.y = 0;
    const wallBoss = placeBoss(wall, ARENA.halfWidth - MINI_BOSS_RADIUS - 48, 0);
    wallBoss.moveSpeed = 0;
    const wallAim = stepUntil(
      wall,
      () => wall.miniBoss?.phase === "chargeAim" || wall.miniBoss?.phase === "chargeLock",
      Math.ceil(MINI_BOSS_CHASE_MS / (FIXED_DT * 1000)) + 8,
    );
    expect(wallAim).toBe(true);
    const wallCorridor = miniBossChargeCorridor(
      wallBoss.x,
      wallBoss.y,
      1,
      0,
      wallBoss.radius,
    );
    expect(wallCorridor.length).toBeLessThan(MINI_BOSS_CHARGE_LENGTH);
    expect(wallCorridor.x2).toBeLessThanOrEqual(ARENA.halfWidth - wallBoss.radius + 0.01);
    expect(Math.abs(wallBoss.x)).toBeLessThanOrEqual(ARENA.halfWidth - wallBoss.radius + 0.01);
  });

  it("tire deux vagues en étoile décalées d'un demi-pas angulaire", () => {
    const game = createGame({ seed: 2206, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    const boss = placeBoss(game, 240, 0);
    boss.moveSpeed = 0;
    if (game.miniBoss) {
      game.miniBoss.phase = "recover";
      game.miniBoss.phaseMs = 0;
    }

    stepGame(game, idle(), FIXED_DT);
    expect(game.miniBoss?.phase).toBe("volley");
    const firstWave = game.projectiles.filter((shot) => shot.owner === "enemy");
    expect(firstWave).toHaveLength(MINI_BOSS_VOLLEY_COUNT);
    const firstAngles = firstWave.map((shot) => Math.atan2(shot.vy, shot.vx));

    const secondReady = stepUntil(
      game,
      () => game.projectiles.filter((shot) => shot.owner === "enemy").length >= MINI_BOSS_VOLLEY_COUNT * 2,
      40,
    );
    expect(secondReady).toBe(true);
    const allShots = game.projectiles.filter((shot) => shot.owner === "enemy");
    expect(allShots).toHaveLength(MINI_BOSS_VOLLEY_COUNT * 2);
    const step = (Math.PI * 2) / MINI_BOSS_VOLLEY_COUNT;
    const secondAngles = allShots.slice(MINI_BOSS_VOLLEY_COUNT).map((shot) => Math.atan2(shot.vy, shot.vx));
    const first = firstAngles[0] ?? 0;
    let best = Math.PI;
    for (const angle of secondAngles) {
      const delta = Math.abs(Math.atan2(Math.sin(angle - first), Math.cos(angle - first)));
      best = Math.min(best, Math.abs(delta - step * 0.5));
    }
    expect(best).toBeLessThan(0.05);
    expect(game.miniBoss?.phase).toBe("chase");
  });

  it("laisse un projectile du Broyeur atteindre les limites de l'arène au lieu de disparaître en chemin", () => {
    expect(MINI_BOSS_PROJECTILE_LIFETIME * MINI_BOSS_PROJECTILE_SPEED).toBeGreaterThanOrEqual(
      miniBossArenaTravelPx(),
    );

    const game = createGame({ seed: 2211, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    game.invincible = true;
    game.player.x = 0;
    game.player.y = -420;
    const boss = placeBoss(game, 0, 0);
    boss.moveSpeed = 0;
    if (game.miniBoss) {
      game.miniBoss.phase = "recover";
      game.miniBoss.phaseMs = 0;
      game.miniBoss.volleysFired = 0;
    }

    stepGame(game, idle(), FIXED_DT);
    const shot = game.projectiles.find((entry) => entry.owner === "enemy" && entry.vx > 0 && Math.abs(entry.vy) < 1);
    expect(shot).toBeDefined();
    if (!shot) {
      return;
    }
    const shotId = shot.id;
    const startX = shot.x;

    const survivedOldLifetime = stepUntil(
      game,
      () => game.timeMs >= 3200,
      240,
    );
    expect(survivedOldLifetime).toBe(true);
    const midFlight = game.projectiles.find((entry) => entry.id === shotId);
    expect(midFlight).toBeDefined();
    expect((midFlight?.x ?? 0) - startX).toBeGreaterThan(280);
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
    expect(game.projectiles.some((entry) => entry.id === shotId)).toBe(false);
  });

  it("récompense la mort avec XP de run, maîtrise, Scraps décalés et toast", () => {
    const game = createGame({ seed: 2207, autoSpawn: false });
    survive(game);
    const boss = placeBoss(game, 220, 0);
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.kills).toBe(1);
    expect(livingMiniBoss(game)).toBeNull();
    expect(game.miniBoss).toBeNull();
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(MINI_BOSS_XP);
    expect(game.masteryXpGained.pulse).toBe(MINI_BOSS_MASTERY_XP);
    expect(game.chassisMasteryXpGained).toBe(MINI_BOSS_MASTERY_XP);
    expect(game.scrapDrops).toHaveLength(MINI_BOSS_SCRAP_PACKETS);
    expect(game.scrapDrops.every((scrap) => scrap.value === MINI_BOSS_SCRAPS_PER_PACKET)).toBe(true);
    const gem = game.gems[0];
    expect(gem).toBeDefined();
    if (!gem) {
      return;
    }
    for (const scrap of game.scrapDrops) {
      const dist = Math.hypot(scrap.x - gem.x, scrap.y - gem.y);
      expect(dist).toBeGreaterThanOrEqual(GEM_RADIUS + SCRAP_RADIUS);
    }
    expect(game.toasts.some((toast) => toast.text === MINI_BOSS_TOAST)).toBe(true);
    expect(maxAliveEnemyRadius(game.enemies)).toBeLessThan(MINI_BOSS_RADIUS);
  });

  it("expose le spawn dev et le saut à 09:50", () => {
    const game = createGame({ seed: 2208, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    expect(game.miniBossSpawned).toBe(false);
    const spawned = spawnMiniBossNearPlayer(game);
    expect(spawned).not.toBeNull();
    expect(game.miniBossSpawned).toBe(true);
    expect(livingBosses(game)).toHaveLength(1);
    const again = spawnMiniBossNearPlayer(game);
    expect(again?.id).toBe(spawned?.id);
    expect(livingBosses(game)).toHaveLength(1);

    const timed = createGame({ seed: 2209, autoSpawn: true });
    isolate(timed);
    expect(jumpRunTimeToMiniBossNear(timed)).toBe(true);
    expect(timed.timeMs).toBe(DEV_MINI_BOSS_NEAR_MS);
    expect(livingBosses(timed)).toHaveLength(0);
    timed.timeMs = MINI_BOSS_TIME_MS;
    stepGame(timed, idle(), FIXED_DT);
    expect(livingBosses(timed)).toHaveLength(1);
  });

  it("met à jour le rayon max vivant pour les collisions du Broyeur", () => {
    const game = createGame({ seed: 2210, autoSpawn: false });
    isolate(game);
    game.autoSpawn = false;
    expect(maxAliveEnemyRadius(game.enemies)).toBeLessThan(MINI_BOSS_RADIUS);
    placeBoss(game, 220, 0);
    expect(maxAliveEnemyRadius(game.enemies)).toBe(MINI_BOSS_RADIUS);
  });
});
