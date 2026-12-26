import { describe, expect, it } from "vitest";
import { CONTACT_COOLDOWN_MS, ENEMIES } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import { applyJammerZoneDamage, dropJammerZone } from "../src/engine/jammer";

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

describe("cooldown de contact par ennemi", () => {
  it("applique les dégâts de chaque ennemi au contact sur le même tick", () => {
    const game = createGame({ seed: 501, autoSpawn: false });
    game.weapons = [];
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(hp - game.player.hp).toBe(30);
    expect(game.enemies.every((enemy) => enemy.contactCooldownMs === CONTACT_COOLDOWN_MS)).toBe(true);
  });

  it("respecte le cooldown de 650 ms d'un même ennemi", () => {
    const game = createGame({ seed: 502, autoSpawn: false });
    game.weapons = [];
    const enemy = spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp - 10);
    expect(enemy.contactCooldownMs).toBe(CONTACT_COOLDOWN_MS);

    pin(enemy, 0, 0);
    pin(game.player, 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp - 10);

    let elapsed = FIXED_DT * 1000;
    while (elapsed < CONTACT_COOLDOWN_MS - 1) {
      pin(enemy, 0, 0);
      pin(game.player, 0, 0);
      stepGame(game, idle(), FIXED_DT);
      elapsed += FIXED_DT * 1000;
    }
    expect(game.player.hp).toBe(hp - 10);

    pin(enemy, 0, 0);
    pin(game.player, 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp - 20);
  });

  it("laisse projectiles, lasers et zones toucher après un hit de contact", () => {
    const contactThenShot = createGame({ seed: 503, autoSpawn: false });
    contactThenShot.weapons = [];
    spawnEnemy(contactThenShot, "scrapDrone", 0, 0);
    stepGame(contactThenShot, idle(), FIXED_DT);
    expect(contactThenShot.player.hp).toBe(90);
    shooterShot(contactThenShot, 12);
    stepGame(contactThenShot, idle(), FIXED_DT);
    expect(contactThenShot.player.hp).toBe(78);

    const contactThenLaser = createGame({ seed: 504, autoSpawn: false });
    contactThenLaser.weapons = [];
    spawnEnemy(contactThenLaser, "scrapDrone", 0, 0);
    stepGame(contactThenLaser, idle(), FIXED_DT);
    expect(contactThenLaser.player.hp).toBe(90);
    const laserDef = ENEMIES.sniper?.laser;
    expect(laserDef).toBeDefined();
    const sniper = spawnEnemy(contactThenLaser, "sniper", laserDef?.preferredRange ?? 370, 0);
    sniper.telegraphMs = 1;
    sniper.aimLocked = true;
    sniper.aimX = 0;
    sniper.aimY = 0;
    const laserHp = contactThenLaser.player.hp;
    let guard = 0;
    while (contactThenLaser.player.hp === laserHp && guard < 8) {
      pin(contactThenLaser.enemies[0] ?? sniper, 80, 0);
      pin(sniper, laserDef?.preferredRange ?? 370, 0);
      pin(contactThenLaser.player, 0, 0);
      stepGame(contactThenLaser, idle(), FIXED_DT);
      guard += 1;
    }
    expect(contactThenLaser.player.hp).toBeCloseTo(laserHp - (laserDef?.beamDamage ?? 20) * sniper.damageScale);

    const contactThenZone = createGame({ seed: 505, autoSpawn: false });
    contactThenZone.weapons = [];
    spawnEnemy(contactThenZone, "scrapDrone", 0, 0);
    stepGame(contactThenZone, idle(), FIXED_DT);
    expect(contactThenZone.player.hp).toBe(90);
    const zoneDef = ENEMIES.jammer?.zone;
    expect(zoneDef).toBeDefined();
    if (!zoneDef) {
      return;
    }
    const zone = dropJammerZone(contactThenZone, 0, 0, zoneDef);
    zone.phase = "active";
    zone.remainingMs = zoneDef.durationMs;
    contactThenZone.jammerTickMs = zoneDef.tickIntervalMs;
    expect(applyJammerZoneDamage(contactThenZone, FIXED_DT)).toBe(true);
    expect(contactThenZone.player.hp).toBe(82);
  });

  it("bloque contact, projectile, laser et zone pendant le dash et en invincible", () => {
    const dashContact = createGame({ seed: 506, autoSpawn: false });
    dashContact.weapons = [];
    spawnEnemy(dashContact, "scrapDrone", 0, 0);
    const dashHp = dashContact.player.hp;
    stepGame(dashContact, idle(true), FIXED_DT);
    expect(dashContact.player.dashing).toBe(true);
    expect(dashContact.player.hp).toBe(dashHp);

    const dashShot = createGame({ seed: 507, autoSpawn: false });
    dashShot.weapons = [];
    shooterShot(dashShot, 12);
    const shotHp = dashShot.player.hp;
    stepGame(dashShot, idle(true), FIXED_DT);
    expect(dashShot.player.hp).toBe(shotHp);

    const inv = createGame({ seed: 508, autoSpawn: false });
    inv.weapons = [];
    inv.invincible = true;
    spawnEnemy(inv, "scrapDrone", 0, 0);
    shooterShot(inv, 12);
    const zoneDef = ENEMIES.jammer?.zone;
    expect(zoneDef).toBeDefined();
    if (zoneDef) {
      const zone = dropJammerZone(inv, 0, 0, zoneDef);
      zone.phase = "active";
      zone.remainingMs = zoneDef.durationMs;
      inv.jammerTickMs = zoneDef.tickIntervalMs;
    }
    const invHp = inv.player.hp;
    stepGame(inv, idle(), FIXED_DT);
    expect(inv.player.hp).toBe(invHp);
    expect(inv.status).toBe("playing");
  });
});
