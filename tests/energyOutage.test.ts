import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_LASER_SPIN_MS,
  DASH,
  DYNAMIC_EVENT_FIRST_MS,
  DYNAMIC_EVENT_INTERVAL_MS,
  ENERGY_OUTAGE_DURATION_MS,
  ENEMIES,
  RELAY_ENEMY_ID,
  WEAPONS,
  weaponDisabledDuringEnergyOutage,
} from "../src/data";
import { startDynamicEvent } from "../src/engine/events";
import { dropJammerZone } from "../src/engine/jammer";
import { FIXED_DT } from "../src/engine/loop";
import { orbitDronePosition } from "../src/engine/orbit";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  spawnMiniBoss,
  stepGame,
} from "../src/engine/simulation";
import { isSupportBuffed, refreshSupportAuras } from "../src/engine/support";
import type { GameState } from "../src/engine/types";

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

function playerShots(game: GameState): number {
  return game.projectiles.filter((shot) => shot.owner === "player").length;
}

function enemyShots(game: GameState): number {
  return game.projectiles.filter((shot) => shot.owner === "enemy").length;
}

describe("Panne énergétique", () => {
  it("déclare Impulsion et Arc Tesla non physiques, Drones Orbitaux physiques", () => {
    expect(WEAPONS.pulse?.physical).toBe(false);
    expect(WEAPONS.teslaArc?.physical).toBe(false);
    expect(WEAPONS.orbitalDrones?.physical).toBe(true);
    expect(weaponDisabledDuringEnergyOutage(false)).toBe(true);
    expect(weaponDisabledDuringEnergyOutage(true)).toBe(false);
  });

  it("bloque Impulsion et Arc Tesla, laisse Drones Orbitaux et Dash actifs", () => {
    const pulseGame = createGame({ seed: 2901, autoSpawn: false, weaponId: "pulse" });
    pulseGame.autoSpawn = false;
    survive(pulseGame);
    spawnEnemy(pulseGame, "scrapDrone", 180, 0);
    expect(startDynamicEvent(pulseGame, "energyOutage")).toBe(true);
    expect(pulseGame.activeEvent?.durationMs).toBe(ENERGY_OUTAGE_DURATION_MS);
    stepMs(pulseGame, 900);
    expect(playerShots(pulseGame)).toBe(0);

    const teslaGame = createGame({ seed: 2902, autoSpawn: false, weaponId: "teslaArc" });
    teslaGame.autoSpawn = false;
    survive(teslaGame);
    spawnEnemy(teslaGame, "scrapDrone", 120, 0);
    expect(startDynamicEvent(teslaGame, "energyOutage")).toBe(true);
    stepMs(teslaGame, 900);
    expect(teslaGame.chains).toHaveLength(0);

    const droneGame = createGame({ seed: 2903, autoSpawn: false, weaponId: "orbitalDrones" });
    droneGame.autoSpawn = false;
    survive(droneGame);
    const drones = droneGame.weapons[0];
    expect(drones?.physical).toBe(true);
    const drone = orbitDronePosition(
      droneGame.player.x,
      droneGame.player.y,
      drones?.orbitRadius ?? 70,
      drones?.orbitAngle ?? 0,
      0,
      drones?.droneCount ?? 2,
    );
    const prey = spawnEnemy(droneGame, "scrapDrone", drone.x, drone.y);
    prey.moveSpeed = 0;
    prey.hp = 200;
    prey.maxHp = 200;
    const hpBefore = prey.hp;
    const angleBefore = drones?.orbitAngle ?? 0;
    expect(startDynamicEvent(droneGame, "energyOutage")).toBe(true);
    stepMs(droneGame, 240);
    const live = droneGame.enemies.find((enemy) => enemy.id === prey.id);
    expect(droneGame.weapons[0]?.orbitAngle).not.toBe(angleBefore);
    expect((live?.hp ?? 0) < hpBefore || droneGame.kills > 0).toBe(true);

    const dashGame = createGame({ seed: 2904, autoSpawn: false });
    isolate(dashGame);
    expect(startDynamicEvent(dashGame, "energyOutage")).toBe(true);
    stepGame(dashGame, idle(true), FIXED_DT);
    expect(dashGame.player.dashing).toBe(true);
    expect(dashGame.player.dashMs).toBeGreaterThan(0);
    expect(DASH.durationMs).toBeGreaterThan(0);
  });

  it("coupe Tireur, Sniper, projectiles du Broyeur et lasers / spirale du Noyau Oméga", () => {
    const shooterGame = createGame({ seed: 2905, autoSpawn: false });
    isolate(shooterGame);
    const shooterRange = ENEMIES.shooter?.ranged?.preferredRange ?? 336;
    const shooter = spawnEnemy(shooterGame, "shooter", shooterRange, 0);
    shooter.moveSpeed = 0;
    shooter.fireCooldownMs = 0;
    expect(startDynamicEvent(shooterGame, "energyOutage")).toBe(true);
    stepMs(shooterGame, 1800);
    expect(enemyShots(shooterGame)).toBe(0);
    expect(shooter.telegraphMs).toBe(0);

    const sniperGame = createGame({ seed: 2906, autoSpawn: false });
    isolate(sniperGame);
    const sniperRange = ENEMIES.sniper?.laser?.preferredRange ?? 370;
    const sniper = spawnEnemy(sniperGame, "sniper", sniperRange, 0);
    sniper.moveSpeed = 0;
    sniper.fireCooldownMs = 0;
    sniper.telegraphMs = ENEMIES.sniper?.laser?.telegraphMs ?? 1000;
    sniper.aimX = 0;
    sniper.aimY = 0;
    expect(startDynamicEvent(sniperGame, "energyOutage")).toBe(true);
    expect(sniper.telegraphMs).toBe(0);
    expect(sniper.aimLocked).toBe(false);
    stepMs(sniperGame, 1400);
    expect(sniperGame.lasers).toHaveLength(0);

    const miniGame = createGame({ seed: 2907, autoSpawn: false });
    isolate(miniGame);
    const miniBoss = spawnMiniBoss(miniGame, 240, 0);
    expect(miniBoss).toBeDefined();
    if (!miniBoss || !miniGame.miniBoss) {
      throw new Error("Broyeur manquant");
    }
    miniBoss.moveSpeed = 0;
    miniGame.miniBoss.phase = "recover";
    miniGame.miniBoss.phaseMs = 0;
    expect(startDynamicEvent(miniGame, "energyOutage")).toBe(true);
    stepMs(miniGame, 80);
    expect(enemyShots(miniGame)).toBe(0);
    const miniPhase: string = miniGame.miniBoss?.phase ?? "";
    expect(miniPhase === "volley" || miniPhase === "chase").toBe(true);

    const chargeGame = createGame({ seed: 2913, autoSpawn: false });
    isolate(chargeGame);
    const charger = spawnMiniBoss(chargeGame, 220, 0);
    expect(charger).toBeDefined();
    if (!charger || !chargeGame.miniBoss) {
      throw new Error("Broyeur manquant");
    }
    charger.moveSpeed = 0;
    chargeGame.miniBoss.phase = "charge";
    chargeGame.miniBoss.chargeDirX = -1;
    chargeGame.miniBoss.chargeDirY = 0;
    chargeGame.miniBoss.chargeOriginX = charger.x;
    chargeGame.miniBoss.chargeOriginY = charger.y;
    chargeGame.miniBoss.chargeLength = 180;
    chargeGame.miniBoss.chargeTraveled = 0;
    const chargeX = charger.x;
    expect(startDynamicEvent(chargeGame, "energyOutage")).toBe(true);
    stepMs(chargeGame, 200);
    expect(charger.x).toBeLessThan(chargeX - 20);

    const laserGame = createGame({ seed: 2908, autoSpawn: false });
    isolate(laserGame);
    laserGame.player.hp = 100;
    laserGame.player.maxHp = 100;
    const omega = spawnBigBoss(laserGame, 0, 0);
    expect(omega).toBeDefined();
    if (!omega || !laserGame.bigBoss) {
      throw new Error("Noyau Oméga manquant");
    }
    omega.moveSpeed = 0;
    laserGame.bigBoss.phase = "laserSpin";
    laserGame.bigBoss.phaseMs = BIG_BOSS_LASER_SPIN_MS;
    laserGame.bigBoss.laserAngle = 0;
    pin(laserGame.player, 140, 0);
    expect(startDynamicEvent(laserGame, "energyOutage")).toBe(true);
    const frozenAngle = laserGame.bigBoss.laserAngle;
    const frozenPhase = laserGame.bigBoss.phaseMs;
    stepMs(laserGame, 400);
    expect(laserGame.player.hp).toBe(100);
    expect(laserGame.bigBoss?.phase).toBe("laserSpin");
    expect(laserGame.bigBoss?.laserAngle).toBe(frozenAngle);
    expect(laserGame.bigBoss?.phaseMs).toBe(frozenPhase);

    const spiralGame = createGame({ seed: 2909, autoSpawn: false });
    isolate(spiralGame);
    const spiralBoss = spawnBigBoss(spiralGame, 0, 0);
    expect(spiralBoss).toBeDefined();
    if (!spiralBoss || !spiralGame.bigBoss) {
      throw new Error("Noyau Oméga manquant");
    }
    spiralBoss.moveSpeed = 0;
    spiralGame.projectiles.push({
      id: 8801,
      x: 80,
      y: 0,
      vx: 88,
      vy: 0,
      damage: 13,
      radius: 8,
      lifeMs: 2000,
      color: 0xff_6a_c8,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
    });
    spiralGame.bigBoss.phase = "spiral";
    spiralGame.bigBoss.phaseMs = 800;
    spiralGame.bigBoss.spiralShotMs = 0;
    spiralGame.bigBoss.spiralAngle = 0;
    expect(startDynamicEvent(spiralGame, "energyOutage")).toBe(true);
    stepMs(spiralGame, 240);
    expect(spiralGame.projectiles.some((shot) => shot.id === 8801)).toBe(true);
    expect(spiralGame.projectiles.filter((shot) => shot.owner === "enemy" && shot.id !== 8801)).toHaveLength(
      0,
    );
  });

  it("laisse Chasseur, charge du Broyeur déjà couverte, Relais, Brouilleur et frappes orbitales actifs", () => {
    const hunterGame = createGame({ seed: 2910, autoSpawn: false });
    isolate(hunterGame);
    hunterGame.player.hp = 100;
    hunterGame.player.maxHp = 100;
    spawnEnemy(hunterGame, "scrapDrone", 0, 0);
    expect(startDynamicEvent(hunterGame, "energyOutage")).toBe(true);
    stepGame(hunterGame, idle(), FIXED_DT);
    expect(hunterGame.player.hp).toBeLessThan(100);

    const relayGame = createGame({ seed: 2911, autoSpawn: false });
    isolate(relayGame);
    const hunter = spawnEnemy(relayGame, "scrapDrone", 40, 0);
    spawnEnemy(relayGame, RELAY_ENEMY_ID, 80, 0);
    expect(startDynamicEvent(relayGame, "energyOutage")).toBe(true);
    refreshSupportAuras(relayGame);
    expect(isSupportBuffed(relayGame, hunter)).toBe(true);

    const jammerGame = createGame({ seed: 2912, autoSpawn: false });
    isolate(jammerGame);
    jammerGame.player.hp = 100;
    jammerGame.player.maxHp = 100;
    const zoneDef = ENEMIES.jammer?.zone;
    expect(zoneDef).toBeDefined();
    if (!zoneDef) {
      throw new Error("Zone Brouilleur manquante");
    }
    const zone = dropJammerZone(jammerGame, 0, 0, zoneDef);
    zone.phase = "active";
    zone.remainingMs = zoneDef.durationMs;
    expect(startDynamicEvent(jammerGame, "energyOutage")).toBe(true);
    stepMs(jammerGame, zoneDef.tickIntervalMs + 40);
    expect(jammerGame.player.hp).toBeLessThan(100);

    const orbitalGame = createGame({ seed: 2914, autoSpawn: false });
    isolate(orbitalGame);
    orbitalGame.player.hp = 100;
    orbitalGame.player.maxHp = 100;
    const orbitalBoss = spawnBigBoss(orbitalGame, 260, 0);
    expect(orbitalBoss).toBeDefined();
    if (!orbitalBoss || !orbitalGame.bigBoss) {
      throw new Error("Noyau Oméga manquant");
    }
    orbitalBoss.moveSpeed = 0;
    orbitalGame.bigBoss.phase = "orbital";
    orbitalGame.bigBoss.phaseMs = 80;
    orbitalGame.orbitalStrikes.push({
      id: 7701,
      x: 0,
      y: 0,
      radius: 74,
      phase: "telegraph",
      remainingMs: 40,
      telegraphMaxMs: 1000,
      damage: 22,
    });
    pin(orbitalGame.player, 0, 0);
    expect(startDynamicEvent(orbitalGame, "energyOutage")).toBe(true);
    stepMs(orbitalGame, 80);
    expect(orbitalGame.player.hp).toBeLessThan(100);
  });

  it("déclenche la Panne énergétique via F2 sans enchaîner l'événement planifié", () => {
    const game = createGame({ seed: 2915, autoSpawn: false });
    isolate(game);
    expect(startDynamicEvent(game, "energyOutage")).toBe(true);
    expect(game.activeEvent?.id).toBe("energyOutage");
    expect(game.nextEventMs).toBe(
      Math.max(
        DYNAMIC_EVENT_FIRST_MS,
        game.timeMs + ENERGY_OUTAGE_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
      ),
    );

    game.status = "paused";
    expect(startDynamicEvent(game, "energyOutage")).toBe(false);
    game.status = "playing";
    expect(startDynamicEvent(game, "lightningStorm")).toBe(false);

    const chainGame = createGame({ seed: 2916, autoSpawn: false });
    isolate(chainGame);
    chainGame.timeMs = DYNAMIC_EVENT_FIRST_MS - 800;
    expect(startDynamicEvent(chainGame, "energyOutage")).toBe(true);
    const deferred = chainGame.nextEventMs;
    expect(deferred).toBeGreaterThanOrEqual(
      chainGame.timeMs + ENERGY_OUTAGE_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS,
    );
    stepMs(chainGame, ENERGY_OUTAGE_DURATION_MS + 80);
    expect(chainGame.activeEvent).toBeNull();
    expect(chainGame.timeMs).toBeGreaterThan(DYNAMIC_EVENT_FIRST_MS);
    expect(chainGame.nextEventMs).toBe(deferred);
    stepMs(chainGame, 400);
    expect(chainGame.activeEvent).toBeNull();
  });

  it("reprend Impulsion après la fin de la panne", () => {
    const game = createGame({ seed: 2917, autoSpawn: false, weaponId: "pulse" });
    game.autoSpawn = false;
    survive(game);
    const prey = spawnEnemy(game, "scrapDrone", 180, 0);
    prey.moveSpeed = 0;
    prey.hp = 400;
    prey.maxHp = 400;
    expect(startDynamicEvent(game, "energyOutage")).toBe(true);
    stepMs(game, ENERGY_OUTAGE_DURATION_MS + 40);
    expect(game.activeEvent).toBeNull();
    stepMs(game, 900);
    expect(playerShots(game)).toBeGreaterThan(0);
  });
});
