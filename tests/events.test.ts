import { describe, expect, it } from "vitest";
import {
  ARENA,
  BIG_BOSS_TIME_MS,
  DASH,
  DYNAMIC_EVENT_CADENCE_MS,
  DYNAMIC_EVENT_FIRST_MS,
  DYNAMIC_EVENT_IDS,
  DYNAMIC_EVENT_INTERVAL_MS,
  DYNAMIC_EVENTS,
  ENERGY_OUTAGE_DURATION_MS,
  GRAVITY_SHIFT_DURATION_MS,
  ENEMIES,
  LIGHTNING_BOSS_HP_RATIO,
  LIGHTNING_ENEMY_HP_RATIO,
  LIGHTNING_MAX_STRIKES,
  LIGHTNING_STORM_DURATION_MS,
  LIGHTNING_STRIKE_RADIUS,
  LIGHTNING_TELEGRAPH_MS,
  MINI_BOSS_TIME_MS,
  RELAY_ENEMY_ID,
  RUN_DURATION_MS,
  dynamicEventOverlapsBossWindow,
  lightningEnemyDamage,
  lightningPlayerDamage,
  scheduledDynamicEventStarts,
} from "../src/data";
import { startDynamicEvent } from "../src/engine/events";
import { FIXED_DT } from "../src/engine/loop";
import { circleHitsAnyObstacle } from "../src/engine/obstacles";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  spawnMiniBoss,
  stepGame,
} from "../src/engine/simulation";
import { refreshSupportAuras } from "../src/engine/support";
import type { GameState, LightningStrike } from "../src/engine/types";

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
  afterStep?: () => void,
): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, { x: input.x, y: input.y, dash: input.dash ?? false }, FIXED_DT);
    afterStep?.();
  }
}

function firstStrike(game: GameState): LightningStrike {
  const strike = game.lightningStrikes[0];
  expect(strike).toBeDefined();
  if (!strike) {
    throw new Error("Impact d'éclair manquant");
  }
  return strike;
}

function isolateFirstStrike(game: GameState): LightningStrike {
  const strike = firstStrike(game);
  game.lightningStrikes = [strike];
  game.nextLightningStrikeMs = 60_000;
  return strike;
}

function waitForBlast(game: GameState, strikeId: number, pinPlayer = false): LightningStrike {
  const start = game.lightningStrikes.find((strike) => strike.id === strikeId);
  expect(start).toBeDefined();
  if (!start) {
    throw new Error("Impact d'éclair manquant");
  }
  const x = start.x;
  const y = start.y;
  let guard = 0;
  while (guard < 180) {
    const live = game.lightningStrikes.find((strike) => strike.id === strikeId);
    if (!live || live.phase === "blast") {
      if (!live) {
        throw new Error("Impact disparu avant la détonation");
      }
      return live;
    }
    if (pinPlayer) {
      pin(game.player, x, y);
    }
    stepGame(game, idle(), FIXED_DT);
    if (pinPlayer) {
      pin(game.player, x, y);
    }
    guard += 1;
  }
  throw new Error("Détonation d'éclair trop longue");
}

describe("événements dynamiques", () => {
  it("déclenche un événement dynamique vers 02:00 puis le termine proprement", () => {
    const game = createGame({ seed: 2701, autoSpawn: false });
    isolate(game);
    expect(game.activeEvent).toBeNull();
    expect(game.nextEventMs).toBe(DYNAMIC_EVENT_FIRST_MS);

    game.timeMs = DYNAMIC_EVENT_FIRST_MS - 40;
    stepMs(game, 20);
    expect(game.activeEvent).toBeNull();

    stepMs(game, 40);
    const startedId = game.activeEvent?.id;
    expect(
      startedId === "lightningStorm" || startedId === "energyOutage" || startedId === "gravityShift",
    ).toBe(true);
    expect(game.activeEvent?.durationMs).toBe(
      startedId ? DYNAMIC_EVENTS[startedId].durationMs : 0,
    );
    if (startedId === "lightningStorm") {
      expect(game.lightningStrikes.length).toBeGreaterThan(0);
    }
    if (startedId === "gravityShift") {
      expect(game.gravityWells.length).toBeGreaterThanOrEqual(2);
    }
    expect(game.nextEventMs).toBeGreaterThanOrEqual(game.timeMs + DYNAMIC_EVENT_CADENCE_MS - 50);

    const durationMs = game.activeEvent?.durationMs ?? 0;
    stepMs(game, durationMs + 40);
    expect(game.activeEvent).toBeNull();

    if (startedId === "lightningStorm") {
      stepMs(game, LIGHTNING_TELEGRAPH_MS + 280);
      expect(game.lightningStrikes).toHaveLength(0);
    }
    if (startedId === "gravityShift") {
      expect(game.gravityWells).toHaveLength(0);
    }
  });

  it("n'autorise qu'un seul événement actif et reprend ensuite le planning", () => {
    const game = createGame({ seed: 2702, autoSpawn: false });
    isolate(game);
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    const firstRemaining = game.activeEvent?.remainingMs ?? 0;
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    expect(game.activeEvent?.remainingMs).toBe(LIGHTNING_STORM_DURATION_MS);
    expect(game.activeEvent?.remainingMs).toBeGreaterThanOrEqual(firstRemaining);

    game.timeMs = DYNAMIC_EVENT_FIRST_MS + 10;
    game.nextEventMs = DYNAMIC_EVENT_FIRST_MS;
    stepMs(game, 20);
    expect(game.activeEvent?.id).toBe("lightningStorm");

    stepMs(game, LIGHTNING_STORM_DURATION_MS + 40);
    expect(game.activeEvent?.id).not.toBe("lightningStorm");
    expect(
      game.activeEvent?.id === "energyOutage" || game.activeEvent?.id === "gravityShift",
    ).toBe(true);
  });

  it("place les impacts télégraphiés dans l'arène et hors des obstacles", () => {
    const game = createGame({ seed: 2703, autoSpawn: false });
    isolate(game);
    game.obstacles.push({
      id: 9001,
      kind: "block",
      x: 90,
      y: 0,
      halfWidth: 48,
      halfHeight: 48,
    });
    game.player.x = ARENA.halfWidth - 18;
    game.player.y = 0;
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);

    const seen = new Set<number>();
    const inspect = (): void => {
      for (const strike of game.lightningStrikes) {
        seen.add(strike.id);
        expect(strike.radius).toBe(LIGHTNING_STRIKE_RADIUS);
        expect(Math.abs(strike.x)).toBeLessThanOrEqual(ARENA.halfWidth - strike.radius + 1e-6);
        expect(Math.abs(strike.y)).toBeLessThanOrEqual(ARENA.halfHeight - strike.radius + 1e-6);
        expect(circleHitsAnyObstacle(game.obstacles, strike.x, strike.y, strike.radius)).toBe(false);
        if (strike.phase === "telegraph") {
          expect(strike.telegraphMaxMs).toBe(LIGHTNING_TELEGRAPH_MS);
        }
      }
      expect(game.lightningStrikes.length).toBeLessThanOrEqual(LIGHTNING_MAX_STRIKES);
    };

    inspect();
    let farthest = 0;
    stepMs(game, 2400, idle(), () => {
      inspect();
      for (const strike of game.lightningStrikes) {
        farthest = Math.max(
          farthest,
          Math.hypot(strike.x - game.player.x, strike.y - game.player.y),
        );
      }
    });
    expect(seen.size).toBeGreaterThan(2);
    expect(farthest).toBeGreaterThan(400);
  });

  it("inflige des dégâts d'éclair aux ennemis, y compris kill et loot", () => {
    const game = createGame({ seed: 2704, autoSpawn: false });
    isolate(game);
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    const strike = isolateFirstStrike(game);
    const hunter = spawnEnemy(game, "scrapDrone", strike.x, strike.y);
    hunter.hp = 200;
    hunter.maxHp = 200;
    hunter.moveSpeed = 0;
    const hpBefore = hunter.hp;
    waitForBlast(game, strike.id);
    const live = game.enemies.find((enemy) => enemy.id === hunter.id);
    expect(live).toBeDefined();
    expect(live?.hp).toBeCloseTo(hpBefore - hunter.maxHp * LIGHTNING_ENEMY_HP_RATIO);
    expect(live?.hitFlashMs).toBeGreaterThan(0);

    const eliteGame = createGame({ seed: 2711, autoSpawn: false });
    isolate(eliteGame);
    expect(startDynamicEvent(eliteGame, "lightningStorm")).toBe(true);
    const eliteStrike = isolateFirstStrike(eliteGame);
    const elite = spawnEnemy(eliteGame, "scrapDrone", eliteStrike.x, eliteStrike.y, true);
    elite.moveSpeed = 0;
    const eliteHpBefore = elite.hp;
    waitForBlast(eliteGame, eliteStrike.id);
    const liveElite = eliteGame.enemies.find((enemy) => enemy.id === elite.id);
    expect(liveElite?.hp).toBeCloseTo(eliteHpBefore - elite.maxHp * LIGHTNING_ENEMY_HP_RATIO);

    const killGame = createGame({ seed: 2705, autoSpawn: false });
    isolate(killGame);
    expect(startDynamicEvent(killGame, "lightningStorm")).toBe(true);
    const killStrike = isolateFirstStrike(killGame);
    const prey = spawnEnemy(killGame, "scrapDrone", killStrike.x, killStrike.y);
    prey.hp = prey.maxHp * LIGHTNING_ENEMY_HP_RATIO * 0.5;
    prey.moveSpeed = 0;
    const gemsBefore = killGame.gems.length;
    waitForBlast(killGame, killStrike.id);
    expect(killGame.enemies.find((enemy) => enemy.id === prey.id)).toBeUndefined();
    expect(killGame.kills).toBe(1);
    expect(killGame.gems.length).toBeGreaterThan(gemsBefore);
  });

  it("respecte l'aura Relais sur les dégâts d'éclair", () => {
    const game = createGame({ seed: 2706, autoSpawn: false });
    isolate(game);
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    const strike = isolateFirstStrike(game);
    const hunter = spawnEnemy(game, "scrapDrone", strike.x, strike.y);
    hunter.hp = 200;
    hunter.maxHp = 200;
    hunter.moveSpeed = 0;
    const relay = spawnEnemy(game, RELAY_ENEMY_ID, strike.x + 40, strike.y);
    relay.moveSpeed = 0;
    refreshSupportAuras(game);
    const hpBefore = hunter.hp;
    waitForBlast(game, strike.id);
    const live = game.enemies.find((enemy) => enemy.id === hunter.id);
    const factor = ENEMIES.relay?.support?.damageTakenFactor ?? 1;
    expect(live?.hp).toBeCloseTo(hpBefore - hunter.maxHp * LIGHTNING_ENEMY_HP_RATIO * factor);
  });

  it("plafonne les dégâts d'éclair à 5 % des PV max des boss", () => {
    const miniGame = createGame({ seed: 2712, autoSpawn: false });
    isolate(miniGame);
    expect(startDynamicEvent(miniGame, "lightningStorm")).toBe(true);
    const miniStrike = isolateFirstStrike(miniGame);
    const miniBoss = spawnMiniBoss(miniGame, miniStrike.x, miniStrike.y);
    expect(miniBoss).toBeDefined();
    if (!miniBoss) {
      throw new Error("Broyeur manquant");
    }
    miniBoss.moveSpeed = 0;
    const miniHpBefore = miniBoss.hp;
    waitForBlast(miniGame, miniStrike.id);
    const liveMini = miniGame.enemies.find((enemy) => enemy.id === miniBoss.id);
    expect(liveMini?.hp).toBeCloseTo(miniHpBefore - miniBoss.maxHp * LIGHTNING_BOSS_HP_RATIO);
    expect(lightningEnemyDamage(miniBoss.maxHp, miniBoss.defId)).toBeCloseTo(
      miniBoss.maxHp * LIGHTNING_BOSS_HP_RATIO,
    );

    const bigGame = createGame({ seed: 2713, autoSpawn: false });
    isolate(bigGame);
    expect(startDynamicEvent(bigGame, "lightningStorm")).toBe(true);
    const bigStrike = isolateFirstStrike(bigGame);
    const bigBoss = spawnBigBoss(bigGame, bigStrike.x, bigStrike.y);
    expect(bigBoss).toBeDefined();
    if (!bigBoss) {
      throw new Error("Noyau Oméga manquant");
    }
    bigBoss.moveSpeed = 0;
    const bigHpBefore = bigBoss.hp;
    waitForBlast(bigGame, bigStrike.id);
    const liveBig = bigGame.enemies.find((enemy) => enemy.id === bigBoss.id);
    expect(liveBig?.hp).toBeCloseTo(bigHpBefore - bigBoss.maxHp * LIGHTNING_BOSS_HP_RATIO);
  });

  it("inflige des dégâts d'éclair au joueur et respecte Dash / F1", () => {
    const hitGame = createGame({ seed: 2707, autoSpawn: false });
    isolate(hitGame);
    hitGame.player.hp = 100;
    hitGame.player.maxHp = 100;
    expect(startDynamicEvent(hitGame, "lightningStorm")).toBe(true);
    const hitStrike = isolateFirstStrike(hitGame);
    pin(hitGame.player, hitStrike.x, hitStrike.y);
    waitForBlast(hitGame, hitStrike.id, true);
    expect(hitGame.player.hp).toBeCloseTo(100 - lightningPlayerDamage(hitGame.tier));

    const dashGame = createGame({ seed: 2708, autoSpawn: false });
    isolate(dashGame);
    dashGame.player.hp = 100;
    dashGame.player.maxHp = 100;
    expect(startDynamicEvent(dashGame, "lightningStorm")).toBe(true);
    const dashStrike = isolateFirstStrike(dashGame);
    pin(dashGame.player, dashStrike.x, dashStrike.y);
    let guard = 0;
    while (dashStrike.phase === "telegraph" && dashStrike.remainingMs > DASH.durationMs * 0.45 && guard < 180) {
      pin(dashGame.player, dashStrike.x, dashStrike.y);
      stepGame(dashGame, idle(), FIXED_DT);
      guard += 1;
    }
    pin(dashGame.player, dashStrike.x, dashStrike.y);
    stepGame(dashGame, idle(true), FIXED_DT);
    expect(dashGame.player.dashing).toBe(true);
    while (dashStrike.phase === "telegraph" && guard < 200) {
      pin(dashGame.player, dashStrike.x, dashStrike.y);
      stepGame(dashGame, idle(), FIXED_DT);
      guard += 1;
    }
    expect(dashGame.player.hp).toBe(100);

    const godGame = createGame({ seed: 2709, autoSpawn: false });
    isolate(godGame);
    godGame.player.hp = 100;
    godGame.player.maxHp = 100;
    godGame.invincible = true;
    expect(startDynamicEvent(godGame, "lightningStorm")).toBe(true);
    const godStrike = isolateFirstStrike(godGame);
    pin(godGame.player, godStrike.x, godStrike.y);
    waitForBlast(godGame, godStrike.id, true);
    expect(godGame.player.hp).toBe(100);
  });

  it("déclenche la Tempête d'éclairs manuellement pour le playtest F2", () => {
    const game = createGame({ seed: 2710, autoSpawn: false });
    isolate(game);
    expect(game.timeMs).toBe(0);
    expect(game.activeEvent).toBeNull();
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    expect(game.activeEvent?.id).toBe("lightningStorm");
    expect(game.lightningStrikes.length).toBeGreaterThan(0);
    expect(game.nextEventMs).toBe(
      Math.max(
        DYNAMIC_EVENT_FIRST_MS,
        game.timeMs + LIGHTNING_STORM_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
      ),
    );

    game.status = "paused";
    expect(startDynamicEvent(game, "lightningStorm")).toBe(false);
  });

  it("empêche une tempête F2 juste avant 02:00 d'enchaîner la tempête planifiée", () => {
    const game = createGame({ seed: 2714, autoSpawn: false });
    isolate(game);
    game.timeMs = DYNAMIC_EVENT_FIRST_MS - 800;
    expect(startDynamicEvent(game, "lightningStorm")).toBe(true);
    expect(game.activeEvent?.id).toBe("lightningStorm");
    const deferred = game.nextEventMs;
    expect(deferred).toBeGreaterThanOrEqual(
      game.timeMs + LIGHTNING_STORM_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
    );

    stepMs(game, LIGHTNING_STORM_DURATION_MS + 80);
    expect(game.activeEvent).toBeNull();
    expect(game.timeMs).toBeGreaterThan(DYNAMIC_EVENT_FIRST_MS);
    expect(game.nextEventMs).toBe(deferred);

    stepMs(game, 400);
    expect(game.activeEvent).toBeNull();
  });

  it("planifie six événements sur une run de 20 minutes, sans recouvrir 10:00 ni 20:00", () => {
    expect(DYNAMIC_EVENT_FIRST_MS).toBe(120_000);
    expect(DYNAMIC_EVENT_INTERVAL_MS).toBe(165_000);
    expect(DYNAMIC_EVENT_CADENCE_MS).toBe(187_000);
    expect(DYNAMIC_EVENT_IDS).toEqual(["lightningStorm", "energyOutage", "gravityShift"]);
    const starts = scheduledDynamicEventStarts(RUN_DURATION_MS);
    expect(starts).toEqual([120_000, 307_000, 494_000, 681_000, 868_000, 1_055_000]);
    expect(starts).toHaveLength(6);
    expect(starts[5]).toBeLessThan(RUN_DURATION_MS);
    expect(DYNAMIC_EVENT_FIRST_MS + 6 * DYNAMIC_EVENT_CADENCE_MS).toBe(1_242_000);

    const durations = [
      LIGHTNING_STORM_DURATION_MS,
      ENERGY_OUTAGE_DURATION_MS,
      GRAVITY_SHIFT_DURATION_MS,
    ];
    for (const startMs of starts) {
      for (const durationMs of durations) {
        expect(dynamicEventOverlapsBossWindow(startMs, durationMs)).toBe(false);
        if (startMs < MINI_BOSS_TIME_MS) {
          expect(startMs + durationMs).toBeLessThanOrEqual(MINI_BOSS_TIME_MS);
        }
        if (startMs < BIG_BOSS_TIME_MS) {
          expect(startMs + durationMs).toBeLessThanOrEqual(BIG_BOSS_TIME_MS);
        }
      }
    }

    const afterBoss = scheduledDynamicEventStarts(RUN_DURATION_MS + 4 * 60 * 1000);
    expect(afterBoss.length).toBeGreaterThan(6);
    expect(afterBoss[6]).toBe(1_242_000);
  });

  it("tire les trois événements dans la pool sans répétition immédiate", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed += 1) {
      const game = createGame({ seed, autoSpawn: false });
      isolate(game);
      game.timeMs = DYNAMIC_EVENT_FIRST_MS;
      game.nextEventMs = DYNAMIC_EVENT_FIRST_MS;
      stepMs(game, 20);
      const first = game.activeEvent?.id;
      expect(
        first === "lightningStorm" || first === "energyOutage" || first === "gravityShift",
      ).toBe(true);
      if (first) {
        seen.add(first);
      }
      const durationMs = game.activeEvent?.durationMs ?? 0;
      stepMs(game, durationMs + 40);
      expect(game.activeEvent).toBeNull();
      game.timeMs = game.nextEventMs;
      stepMs(game, 20);
      const second = game.activeEvent?.id;
      expect(
        second === "lightningStorm" || second === "energyOutage" || second === "gravityShift",
      ).toBe(true);
      expect(second).not.toBe(first);
    }
    expect(seen.has("lightningStorm")).toBe(true);
    expect(seen.has("energyOutage")).toBe(true);
    expect(seen.has("gravityShift")).toBe(true);
  }, 20_000);

  it("n'attire les gemmes et les Scraps qu'une fois pendant la Tempête d'éclairs", () => {
    const calm = createGame({ seed: 4030, autoSpawn: false });
    isolate(calm);
    calm.obstacles = [];
    calm.player.pickupRadius = 25;
    calm.gems.push({ id: 1, x: 32, y: 0, value: 4, radius: 6 });
    calm.scrapDrops.push({ id: 2, x: 32, y: 8, value: 3, radius: 7 });
    stepGame(calm, idle(), FIXED_DT);
    const calmGemDist = Math.hypot((calm.gems[0]?.x ?? 0) - calm.player.x, (calm.gems[0]?.y ?? 0) - calm.player.y);
    const calmScrapDist = Math.hypot(
      (calm.scrapDrops[0]?.x ?? 0) - calm.player.x,
      (calm.scrapDrops[0]?.y ?? 0) - calm.player.y,
    );

    const storm = createGame({ seed: 4030, autoSpawn: false });
    isolate(storm);
    storm.obstacles = [];
    storm.player.pickupRadius = 25;
    expect(startDynamicEvent(storm, "lightningStorm")).toBe(true);
    storm.lightningStrikes = [];
    storm.nextLightningStrikeMs = 60_000;
    storm.gems.push({ id: 1, x: 32, y: 0, value: 4, radius: 6 });
    storm.scrapDrops.push({ id: 2, x: 32, y: 8, value: 3, radius: 7 });
    stepGame(storm, idle(), FIXED_DT);
    expect(storm.gems).toHaveLength(1);
    expect(storm.scrapDrops).toHaveLength(1);
    const stormGemDist = Math.hypot(
      (storm.gems[0]?.x ?? 0) - storm.player.x,
      (storm.gems[0]?.y ?? 0) - storm.player.y,
    );
    const stormScrapDist = Math.hypot(
      (storm.scrapDrops[0]?.x ?? 0) - storm.player.x,
      (storm.scrapDrops[0]?.y ?? 0) - storm.player.y,
    );
    expect(stormGemDist).toBeCloseTo(calmGemDist, 5);
    expect(stormScrapDist).toBeCloseTo(calmScrapDist, 5);
    expect(32 - stormGemDist).toBeLessThan(8);
  });
});
