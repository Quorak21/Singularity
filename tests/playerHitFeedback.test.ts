import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_LASER_SPIN_MS,
  BIG_BOSS_ORBITAL_RADIUS,
  BIG_BOSS_ORBITAL_TELEGRAPH_MS,
  DASH,
  ENEMIES,
  PLAYER_HIT_TINT_MS,
  lightningPlayerDamage,
} from "../src/data";
import { startDynamicEvent } from "../src/engine/events";
import { playerHitFade } from "../src/engine/fx";
import { applyJammerZoneDamage, dropJammerZone } from "../src/engine/jammer";
import { activateTimedPerk } from "../src/engine/perks";
import { FIXED_DT } from "../src/engine/loop";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  stepGame,
} from "../src/engine/simulation";
import type { GameState, LightningStrike } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function pin(entity: { x: number; y: number }, x: number, y: number): void {
  entity.x = x;
  entity.y = y;
}

function shooterShot(game: GameState, damage: number): void {
  game.projectiles.push({
    id: 901,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    damage,
    radius: 8,
    lifeMs: 400,
    color: 0xff_00_ff,
    pierceRemaining: 0,
    hitIds: [],
    owner: "enemy",
  });
}

function expectHitFeedback(game: GameState, lostHp: number): void {
  expect(game.player.hitFlashMs).toBeGreaterThan(0);
  expect(game.player.hitFlashMs).toBeLessThanOrEqual(PLAYER_HIT_TINT_MS);
  expect(playerHitFade(game.player.hitFlashMs)).toBeGreaterThan(0);
  const hurt = game.popups.find((popup) => popup.kind === "hurt");
  expect(hurt).toBeDefined();
  expect(hurt?.value).toBeCloseTo(lostHp);
}

function expectNoHitFeedback(game: GameState): void {
  expect(game.player.hitFlashMs).toBe(0);
  expect(game.cameraShake.remainingMs).toBe(0);
  expect(game.playerKnock.remainingMs).toBe(0);
  expect(game.popups.some((popup) => popup.kind === "hurt")).toBe(false);
}

function isolateLightningStrike(game: GameState): LightningStrike {
  const strike = game.lightningStrikes[0];
  expect(strike).toBeDefined();
  if (!strike) {
    throw new Error("Impact d'éclair manquant");
  }
  game.lightningStrikes = [strike];
  game.nextLightningStrikeMs = 60_000;
  return strike;
}

describe("feedback de hit joueur", () => {
  it("signale le contact, les projectiles, le laser Sniper et la zone Brouilleur", () => {
    const contact = createGame({ seed: 801, autoSpawn: false });
    contact.weapons = [];
    spawnEnemy(contact, "scrapDrone", 0, 0);
    const contactHp = contact.player.hp;
    stepGame(contact, idle(), FIXED_DT);
    expectHitFeedback(contact, contactHp - contact.player.hp);

    const shot = createGame({ seed: 802, autoSpawn: false });
    shot.weapons = [];
    shooterShot(shot, 12);
    const shotHp = shot.player.hp;
    stepGame(shot, idle(), FIXED_DT);
    expectHitFeedback(shot, shotHp - shot.player.hp);

    const laserGame = createGame({ seed: 803, autoSpawn: false });
    laserGame.weapons = [];
    const laserDef = ENEMIES.sniper?.laser;
    expect(laserDef).toBeDefined();
    const sniper = spawnEnemy(laserGame, "sniper", laserDef?.preferredRange ?? 370, 0);
    sniper.telegraphMs = 1;
    sniper.aimLocked = true;
    sniper.aimX = 0;
    sniper.aimY = 0;
    const laserHp = laserGame.player.hp;
    let guard = 0;
    while (laserGame.player.hp === laserHp && guard < 8) {
      pin(sniper, laserDef?.preferredRange ?? 370, 0);
      pin(laserGame.player, 0, 0);
      stepGame(laserGame, idle(), FIXED_DT);
      guard += 1;
    }
    expect(laserGame.player.hp).toBeLessThan(laserHp);
    expectHitFeedback(laserGame, laserHp - laserGame.player.hp);

    const zoneGame = createGame({ seed: 804, autoSpawn: false });
    zoneGame.weapons = [];
    const zoneDef = ENEMIES.jammer?.zone;
    expect(zoneDef).toBeDefined();
    if (!zoneDef) {
      return;
    }
    const zone = dropJammerZone(zoneGame, 0, 0, zoneDef);
    zone.phase = "active";
    zone.remainingMs = zoneDef.durationMs;
    zoneGame.jammerTickMs = zoneDef.tickIntervalMs;
    const zoneHp = zoneGame.player.hp;
    expect(applyJammerZoneDamage(zoneGame, FIXED_DT)).toBe(true);
    expectHitFeedback(zoneGame, zoneHp - zoneGame.player.hp);
  });

  it("signale les lasers et frappes du Noyau Oméga ainsi que la Tempête d'éclairs", () => {
    const laserGame = createGame({ seed: 805, autoSpawn: false });
    laserGame.weapons = [];
    laserGame.autoSpawn = false;
    const laserBoss = spawnBigBoss(laserGame, 0, 0);
    expect(laserBoss).not.toBeNull();
    if (!laserBoss) {
      return;
    }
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
    stepGame(laserGame, idle(), FIXED_DT);
    expect(laserGame.player.hp).toBeLessThan(laserHp);
    expectHitFeedback(laserGame, laserHp - laserGame.player.hp);

    const orbitGame = createGame({ seed: 806, autoSpawn: false });
    orbitGame.weapons = [];
    orbitGame.autoSpawn = false;
    const orbitBoss = spawnBigBoss(orbitGame, 240, 0);
    expect(orbitBoss).not.toBeNull();
    if (orbitBoss) {
      orbitBoss.moveSpeed = 0;
    }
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
    expect(orbitGame.player.hp).toBeLessThan(orbitHp);
    expectHitFeedback(orbitGame, orbitHp - orbitGame.player.hp);

    const storm = createGame({ seed: 807, autoSpawn: false });
    storm.weapons = [];
    storm.autoSpawn = false;
    storm.player.hp = 100;
    storm.player.maxHp = 100;
    expect(startDynamicEvent(storm, "lightningStorm")).toBe(true);
    const strike = isolateLightningStrike(storm);
    pin(storm.player, strike.x, strike.y);
    let lightningGuard = 0;
    while (strike.phase === "telegraph" && lightningGuard < 180) {
      pin(storm.player, strike.x, strike.y);
      stepGame(storm, idle(), FIXED_DT);
      lightningGuard += 1;
    }
    expect(storm.player.hp).toBeCloseTo(100 - lightningPlayerDamage(storm.tier));
    expectHitFeedback(storm, 100 - storm.player.hp);
  });

  it("signale un hit absorbé par le Bouclier, sans baisser les PV", () => {
    const game = createGame({ seed: 815, autoSpawn: false });
    game.weapons = [];
    game.autoSpawn = false;
    activateTimedPerk(game, "bouclier");
    spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    const shieldHp = game.activePerks[0]?.shieldHp ?? 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp);
    expect(game.activePerks[0]?.shieldHp ?? 0).toBeLessThan(shieldHp);
    expectHitFeedback(game, hp - game.player.hp + (shieldHp - (game.activePerks[0]?.shieldHp ?? 0)));
  });

  it("n'affiche aucun feedback pendant le dash ou l'invincibilité F1", () => {
    const dashContact = createGame({ seed: 808, autoSpawn: false });
    dashContact.weapons = [];
    spawnEnemy(dashContact, "scrapDrone", 0, 0);
    stepGame(dashContact, idle(true), FIXED_DT);
    expect(dashContact.player.dashing).toBe(true);
    expectNoHitFeedback(dashContact);

    const dashShot = createGame({ seed: 809, autoSpawn: false });
    dashShot.weapons = [];
    shooterShot(dashShot, 12);
    stepGame(dashShot, idle(true), FIXED_DT);
    expectNoHitFeedback(dashShot);

    const dashLaser = createGame({ seed: 810, autoSpawn: false });
    dashLaser.weapons = [];
    const laserDef = ENEMIES.sniper?.laser;
    const sniper = spawnEnemy(dashLaser, "sniper", laserDef?.preferredRange ?? 370, 0);
    sniper.telegraphMs = 1;
    sniper.aimLocked = true;
    sniper.aimX = 0;
    sniper.aimY = 0;
    dashLaser.player.dashing = true;
    dashLaser.player.dashMs = 180;
    pin(sniper, laserDef?.preferredRange ?? 370, 0);
    pin(dashLaser.player, 0, 0);
    stepGame(dashLaser, idle(), FIXED_DT);
    expectNoHitFeedback(dashLaser);

    const dashZone = createGame({ seed: 811, autoSpawn: false });
    dashZone.weapons = [];
    const zoneDef = ENEMIES.jammer?.zone;
    if (zoneDef) {
      const zone = dropJammerZone(dashZone, 0, 0, zoneDef);
      zone.phase = "active";
      zone.remainingMs = zoneDef.durationMs;
      dashZone.jammerTickMs = zoneDef.tickIntervalMs;
    }
    dashZone.player.dashing = true;
    dashZone.player.dashMs = 180;
    applyJammerZoneDamage(dashZone, FIXED_DT);
    expectNoHitFeedback(dashZone);

    const dashOrbit = createGame({ seed: 812, autoSpawn: false });
    dashOrbit.weapons = [];
    dashOrbit.orbitalStrikes.push({
      id: 78,
      x: 0,
      y: 0,
      radius: BIG_BOSS_ORBITAL_RADIUS,
      phase: "telegraph",
      remainingMs: 1,
      telegraphMaxMs: BIG_BOSS_ORBITAL_TELEGRAPH_MS,
      damage: 22,
    });
    dashOrbit.player.dashing = true;
    dashOrbit.player.dashMs = 180;
    stepGame(dashOrbit, idle(), FIXED_DT);
    expectNoHitFeedback(dashOrbit);

    const dashStorm = createGame({ seed: 813, autoSpawn: false });
    dashStorm.weapons = [];
    dashStorm.autoSpawn = false;
    expect(startDynamicEvent(dashStorm, "lightningStorm")).toBe(true);
    const dashStrike = isolateLightningStrike(dashStorm);
    pin(dashStorm.player, dashStrike.x, dashStrike.y);
    let dashGuard = 0;
    while (
      dashStrike.phase === "telegraph" &&
      dashStrike.remainingMs > DASH.durationMs * 0.45 &&
      dashGuard < 180
    ) {
      pin(dashStorm.player, dashStrike.x, dashStrike.y);
      stepGame(dashStorm, idle(), FIXED_DT);
      dashGuard += 1;
    }
    pin(dashStorm.player, dashStrike.x, dashStrike.y);
    stepGame(dashStorm, idle(true), FIXED_DT);
    expect(dashStorm.player.dashing).toBe(true);
    while (dashStrike.phase === "telegraph" && dashGuard < 200) {
      pin(dashStorm.player, dashStrike.x, dashStrike.y);
      stepGame(dashStorm, idle(), FIXED_DT);
      dashGuard += 1;
    }
    expectNoHitFeedback(dashStorm);

    const inv = createGame({ seed: 814, autoSpawn: false });
    inv.weapons = [];
    inv.invincible = true;
    spawnEnemy(inv, "scrapDrone", 0, 0);
    shooterShot(inv, 12);
    const invZone = ENEMIES.jammer?.zone;
    if (invZone) {
      const zone = dropJammerZone(inv, 0, 0, invZone);
      zone.phase = "active";
      zone.remainingMs = invZone.durationMs;
      inv.jammerTickMs = invZone.tickIntervalMs;
    }
    inv.orbitalStrikes.push({
      id: 79,
      x: 0,
      y: 0,
      radius: BIG_BOSS_ORBITAL_RADIUS,
      phase: "telegraph",
      remainingMs: 1,
      telegraphMaxMs: BIG_BOSS_ORBITAL_TELEGRAPH_MS,
      damage: 22,
    });
    stepGame(inv, idle(), FIXED_DT);
    expectNoHitFeedback(inv);

    const invSniper = createGame({ seed: 817, autoSpawn: false });
    invSniper.weapons = [];
    invSniper.invincible = true;
    const invSniperDef = ENEMIES.sniper?.laser;
    const invSniperEnemy = spawnEnemy(invSniper, "sniper", invSniperDef?.preferredRange ?? 370, 0);
    invSniperEnemy.telegraphMs = 1;
    invSniperEnemy.aimLocked = true;
    invSniperEnemy.aimX = 0;
    invSniperEnemy.aimY = 0;
    pin(invSniperEnemy, invSniperDef?.preferredRange ?? 370, 0);
    pin(invSniper.player, 0, 0);
    stepGame(invSniper, idle(), FIXED_DT);
    expectNoHitFeedback(invSniper);

    const invLaser = createGame({ seed: 815, autoSpawn: false });
    invLaser.weapons = [];
    invLaser.autoSpawn = false;
    invLaser.invincible = true;
    const invBoss = spawnBigBoss(invLaser, 0, 0);
    if (invBoss) {
      invBoss.moveSpeed = 0;
    }
    invLaser.player.x = 80;
    invLaser.player.y = 0;
    if (invLaser.bigBoss) {
      invLaser.bigBoss.phase = "laserSpin";
      invLaser.bigBoss.phaseMs = BIG_BOSS_LASER_SPIN_MS;
      invLaser.bigBoss.laserAngle = 0;
      invLaser.bigBoss.laserHitCooldownMs = 0;
    }
    stepGame(invLaser, idle(), FIXED_DT);
    expectNoHitFeedback(invLaser);

    const invStorm = createGame({ seed: 816, autoSpawn: false });
    invStorm.weapons = [];
    invStorm.autoSpawn = false;
    invStorm.invincible = true;
    expect(startDynamicEvent(invStorm, "lightningStorm")).toBe(true);
    const invStrike = isolateLightningStrike(invStorm);
    pin(invStorm.player, invStrike.x, invStrike.y);
    let invGuard = 0;
    while (invStrike.phase === "telegraph" && invGuard < 180) {
      pin(invStorm.player, invStrike.x, invStrike.y);
      stepGame(invStorm, idle(), FIXED_DT);
      invGuard += 1;
    }
    expectNoHitFeedback(invStorm);
  });
});
