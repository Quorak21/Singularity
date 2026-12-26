import { describe, expect, it } from "vitest";
import {
  ARENA,
  ELITE_DAMAGE_MULTIPLIER,
  ELITE_FIRST_SPAWN_MS,
  ELITE_GUARANTEED_SCRAPS,
  ELITE_HP_MULTIPLIER,
  ELITE_INTERVAL_EARLY_MS,
  ELITE_INTERVAL_LATE_MS,
  ELITE_INTERVAL_MID_MS,
  ELITE_LATE_TIME_MS,
  ELITE_MASTERY_XP_MULTIPLIER,
  ELITE_MID_TIME_MS,
  ELITE_RADIUS_MULTIPLIER,
  ELITE_SPEED_MULTIPLIER,
  ELITE_XP_MULTIPLIER,
  ENEMIES,
  GEM_RADIUS,
  JAMMER_ENEMY_ID,
  LOOT_SPREAD_MAX_PX,
  LOOT_SPREAD_MIN_PX,
  MAX_ENEMIES,
  RELAY_ENEMY_ID,
  SCRAP_DRONE_ENEMY_ID,
  SCRAP_RADIUS,
  SHOOTER_ENEMY_ID,
  SNIPER_ENEMY_ID,
  SPAWN_DIRECTOR,
  eliteIntervalMs,
  masteryXpForEnemy,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { orbitDronePosition } from "../src/engine/orbit";
import {
  createGame,
  spawnElite,
  spawnEliteNearPlayer,
  spawnEnemy,
  stepGame,
  togglePause,
} from "../src/engine/simulation";
import { enemySpawnRadius, tickSpawnDirector } from "../src/engine/spawn";
import { refreshSupportAuras } from "../src/engine/support";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function isolateEliteDirector(game: GameState): void {
  survive(game);
  game.spawnBudget = 0;
  game.specialistBudget = 0;
  game.pendingSpawnId = null;
  game.nextFormationMs = 999_000;
}

function livingElites(game: GameState) {
  return game.enemies.filter((enemy) => enemy.isElite && enemy.hp > 0);
}

function minSafeDistance(game: GameState, enemyRadius: number): number {
  return game.player.radius + enemyRadius + 72;
}

function expectSafeElite(game: GameState, enemy: GameState["enemies"][number]): void {
  expect(Math.abs(enemy.x)).toBeLessThanOrEqual(ARENA.halfWidth - enemy.radius + 0.01);
  expect(Math.abs(enemy.y)).toBeLessThanOrEqual(ARENA.halfHeight - enemy.radius + 0.01);
  const dist = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
  expect(dist).toBeGreaterThanOrEqual(minSafeDistance(game, enemy.radius) - 0.01);
}

describe("Élites périodiques", () => {
  it("n'autorise que les archétypes de Masse Chasseur et Tireur", () => {
    expect(ENEMIES.scrapDrone?.canBeElite).toBe(true);
    expect(ENEMIES.shooter?.canBeElite).toBe(true);
    expect(ENEMIES.sniper?.canBeElite).toBe(false);
    expect(ENEMIES.relay?.canBeElite).toBe(false);
    expect(ENEMIES.jammer?.canBeElite).toBe(false);

    const game = createGame({ seed: 2101, autoSpawn: false });
    expect(spawnElite(game, SNIPER_ENEMY_ID, 240, 0)).toBeNull();
    expect(spawnElite(game, RELAY_ENEMY_ID, 260, 0)).toBeNull();
    expect(spawnElite(game, JAMMER_ENEMY_ID, 280, 0)).toBeNull();
    expect(spawnEliteNearPlayer(game, SNIPER_ENEMY_ID)).toBeNull();
    expect(game.enemies).toHaveLength(0);

    const forced = spawnEnemy(game, SNIPER_ENEMY_ID, 300, 0, true);
    expect(forced.isElite).toBe(false);
    expect(forced.radius).toBe(ENEMIES.sniper?.radius);
  });

  it("applique les multiplicateurs de rayon, PV, dégâts, vitesse et XP", () => {
    const game = createGame({ seed: 2102, autoSpawn: false });
    const hunter = ENEMIES.scrapDrone;
    const shooter = ENEMIES.shooter;
    expect(hunter).toBeDefined();
    expect(shooter?.ranged).toBeDefined();
    if (!hunter || !shooter?.ranged) {
      return;
    }

    const eliteHunter = spawnElite(game, SCRAP_DRONE_ENEMY_ID, 240, 0);
    const eliteShooter = spawnElite(game, SHOOTER_ENEMY_ID, 280, 40);
    expect(eliteHunter).not.toBeNull();
    expect(eliteShooter).not.toBeNull();
    if (!eliteHunter || !eliteShooter) {
      return;
    }

    expect(eliteHunter.isElite).toBe(true);
    expect(eliteHunter.radius).toBeCloseTo(hunter.radius * ELITE_RADIUS_MULTIPLIER);
    expect(eliteHunter.maxHp).toBe(hunter.maxHp * ELITE_HP_MULTIPLIER);
    expect(eliteHunter.hp).toBe(eliteHunter.maxHp);
    expect(eliteHunter.contactDamage).toBe(hunter.contactDamage * ELITE_DAMAGE_MULTIPLIER);
    expect(eliteHunter.moveSpeed).toBeGreaterThanOrEqual(hunter.moveSpeed * ELITE_SPEED_MULTIPLIER * 0.92);
    expect(eliteHunter.moveSpeed).toBeLessThanOrEqual(hunter.moveSpeed * ELITE_SPEED_MULTIPLIER * 1.08);
    expect(eliteHunter.xp).toBe(hunter.xp * ELITE_XP_MULTIPLIER);
    expect(enemySpawnRadius(SCRAP_DRONE_ENEMY_ID, true)).toBeCloseTo(eliteHunter.radius);

    expect(eliteShooter.radius).toBeCloseTo(shooter.radius * ELITE_RADIUS_MULTIPLIER);
    expect(eliteShooter.maxHp).toBe(shooter.maxHp * ELITE_HP_MULTIPLIER);
    expect(eliteShooter.contactDamage).toBe(shooter.contactDamage * ELITE_DAMAGE_MULTIPLIER);
    expect(eliteShooter.moveSpeed).toBeCloseTo(shooter.moveSpeed * ELITE_SPEED_MULTIPLIER);
    expect(eliteShooter.xp).toBe(shooter.xp * ELITE_XP_MULTIPLIER);

    eliteShooter.x = shooter.ranged.preferredRange;
    eliteShooter.y = 0;
    eliteShooter.fireCooldownMs = 0;
    eliteShooter.telegraphMs = 0;
    game.weapons = [];
    survive(game);

    let shotDamage = 0;
    for (let i = 0; i < 240; i += 1) {
      stepGame(game, idle(), FIXED_DT);
      const shot = game.projectiles.find((projectile) => projectile.owner === "enemy");
      if (shot) {
        shotDamage = shot.damage;
        break;
      }
    }
    expect(shotDamage).toBe(shooter.ranged.projectileDamage * ELITE_DAMAGE_MULTIPLIER);
  });

  it("touche une Élite large près d'une frontière de cellule au contact, projectile, Drones et Arc Tesla", () => {
    const contact = createGame({ seed: 2103, autoSpawn: false });
    contact.weapons = [];
    contact.player.x = 40;
    contact.player.y = 0;
    const contactElite = spawnElite(contact, SCRAP_DRONE_ENEMY_ID, 65, 0);
    expect(contactElite).not.toBeNull();
    if (!contactElite) {
      return;
    }
    const contactHp = contact.player.hp;
    stepGame(contact, idle(), FIXED_DT);
    expect(contact.player.hp).toBe(contactHp - contactElite.contactDamage);

    const shot = createGame({ seed: 2104, autoSpawn: false });
    shot.weapons = [];
    const shotElite = spawnElite(shot, SHOOTER_ENEMY_ID, 65, 0);
    expect(shotElite).not.toBeNull();
    if (!shotElite) {
      return;
    }
    shotElite.hp = 200;
    shotElite.maxHp = 200;
    shotElite.moveSpeed = 0;
    shot.projectiles.push({
      id: 77,
      x: 50,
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
    expect(shot.enemies[0]?.hp).toBe(190);

    const drones = createGame({
      seed: 2105,
      autoSpawn: false,
      weaponId: "orbitalDrones",
    });
    const droneWeapon = drones.weapons[0];
    expect(droneWeapon).toBeDefined();
    if (!droneWeapon) {
      return;
    }
    droneWeapon.rotationSpeed = 0;
    droneWeapon.knockback = 0;
    const drone = orbitDronePosition(0, 0, droneWeapon.orbitRadius, 0, 0, droneWeapon.droneCount);
    const droneElite = spawnElite(drones, SCRAP_DRONE_ENEMY_ID, 65, drone.y);
    expect(droneElite).not.toBeNull();
    if (!droneElite) {
      return;
    }
    droneElite.x = drone.x;
    droneElite.y = drone.y;
    droneElite.hp = 200;
    droneElite.maxHp = 200;
    droneElite.moveSpeed = 0;
    stepGame(drones, idle(), FIXED_DT);
    expect(droneElite.hp).toBe(200 - droneWeapon.damage);

    const tesla = createGame({ seed: 2106, autoSpawn: false, weaponId: "teslaArc" });
    const teslaWeapon = tesla.weapons[0];
    expect(teslaWeapon).toBeDefined();
    if (!teslaWeapon) {
      return;
    }
    const teslaElite = spawnElite(tesla, SCRAP_DRONE_ENEMY_ID, 65, 0);
    expect(teslaElite).not.toBeNull();
    if (!teslaElite) {
      return;
    }
    teslaElite.hp = 200;
    teslaElite.maxHp = 200;
    teslaElite.moveSpeed = 0;
    stepGame(tesla, idle(), FIXED_DT);
    expect(teslaElite.hp).toBe(200 - teslaWeapon.damage);
  });

  it("sépare une Élite d'un mob normal selon leurs rayons réels", () => {
    const game = createGame({ seed: 2107, autoSpawn: false });
    game.weapons = [];
    const elite = spawnElite(game, SCRAP_DRONE_ENEMY_ID, 80, 0);
    const hunter = spawnEnemy(game, SCRAP_DRONE_ENEMY_ID, 80, 0);
    expect(elite).not.toBeNull();
    if (!elite) {
      return;
    }
    elite.moveSpeed = 0;
    hunter.moveSpeed = 0;
    stepGame(game, idle(), FIXED_DT);
    const dist = Math.hypot(elite.x - hunter.x, elite.y - hunter.y);
    expect(dist).toBeGreaterThan(0);
  });

  it("applique l'aura Relais à une Élite comme aux autres non-Relais", () => {
    const game = createGame({ seed: 2108, autoSpawn: false });
    game.weapons = [];
    const elite = spawnElite(game, SCRAP_DRONE_ENEMY_ID, 96, 0);
    spawnEnemy(game, RELAY_ENEMY_ID, 180, 0);
    expect(elite).not.toBeNull();
    if (!elite) {
      return;
    }
    refreshSupportAuras(game);
    expect(elite.supportBuffed).toBe(true);
  });

  it("spawn une Élite en position sûre contre un mur ou un coin, avec son rayon réel", () => {
    const wall = createGame({ seed: 2109, autoSpawn: false });
    isolateEliteDirector(wall);
    wall.player.x = ARENA.halfWidth - wall.player.radius;
    wall.player.y = 0;
    wall.timeMs = ELITE_FIRST_SPAWN_MS;
    wall.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    tickSpawnDirector(wall, FIXED_DT);
    const wallElite = livingElites(wall)[0];
    expect(wallElite).toBeDefined();
    if (!wallElite) {
      return;
    }
    expectSafeElite(wall, wallElite);

    const corner = createGame({ seed: 2110, autoSpawn: false });
    isolateEliteDirector(corner);
    corner.player.x = ARENA.halfWidth - corner.player.radius;
    corner.player.y = ARENA.halfHeight - corner.player.radius;
    corner.timeMs = ELITE_FIRST_SPAWN_MS;
    corner.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    tickSpawnDirector(corner, FIXED_DT);
    const cornerElite = livingElites(corner)[0];
    expect(cornerElite).toBeDefined();
    if (!cornerElite) {
      return;
    }
    expectSafeElite(corner, cornerElite);
  });

  it("reporte le spawn périodique si l'arène est saturée, sans coller l'Élite sur l'exo-squelette", () => {
    const game = createGame({ seed: 2111, autoSpawn: false });
    isolateEliteDirector(game);
    game.timeMs = ELITE_FIRST_SPAWN_MS;
    game.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    for (let i = 0; i < MAX_ENEMIES; i += 1) {
      spawnEnemy(game, SCRAP_DRONE_ENEMY_ID, 400, 0);
    }
    tickSpawnDirector(game, FIXED_DT);
    expect(livingElites(game)).toHaveLength(0);
    expect(game.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS);
    expect(game.eliteCount).toBe(0);
  });

  it("fait apparaître la première Élite à 1:30 puis respecte l'intervalle, uniquement parmi la Masse débloquée", () => {
    expect(eliteIntervalMs(0)).toBe(ELITE_INTERVAL_EARLY_MS);
    expect(eliteIntervalMs(ELITE_MID_TIME_MS - 1)).toBe(ELITE_INTERVAL_EARLY_MS);
    expect(eliteIntervalMs(ELITE_MID_TIME_MS)).toBe(ELITE_INTERVAL_MID_MS);
    expect(eliteIntervalMs(ELITE_LATE_TIME_MS - 1)).toBe(ELITE_INTERVAL_MID_MS);
    expect(eliteIntervalMs(ELITE_LATE_TIME_MS)).toBe(ELITE_INTERVAL_LATE_MS);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === SHOOTER_ENEMY_ID)?.unlockTimeMs).toBe(
      35_000,
    );

    const before = createGame({ seed: 2112, autoSpawn: false });
    isolateEliteDirector(before);
    before.timeMs = ELITE_FIRST_SPAWN_MS - 1;
    before.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    tickSpawnDirector(before, FIXED_DT);
    expect(livingElites(before)).toHaveLength(0);

    const first = createGame({ seed: 2113, autoSpawn: false });
    isolateEliteDirector(first);
    first.timeMs = ELITE_FIRST_SPAWN_MS;
    first.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    tickSpawnDirector(first, FIXED_DT);
    const spawned = livingElites(first);
    expect(spawned).toHaveLength(1);
    expect(spawned[0]?.defId === SCRAP_DRONE_ENEMY_ID || spawned[0]?.defId === SHOOTER_ENEMY_ID).toBe(
      true,
    );
    expect(first.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS + ELITE_INTERVAL_EARLY_MS);
    expect(first.eliteCount).toBe(1);

    first.timeMs = first.nextEliteMs;
    tickSpawnDirector(first, FIXED_DT);
    expect(livingElites(first).length).toBeGreaterThanOrEqual(2);
    expect(first.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS + ELITE_INTERVAL_EARLY_MS * 2);

    const mid = createGame({ seed: 2114, autoSpawn: false });
    isolateEliteDirector(mid);
    mid.timeMs = ELITE_MID_TIME_MS;
    mid.nextEliteMs = ELITE_MID_TIME_MS;
    tickSpawnDirector(mid, FIXED_DT);
    expect(livingElites(mid)).toHaveLength(1);
    expect(mid.nextEliteMs).toBe(ELITE_MID_TIME_MS + ELITE_INTERVAL_MID_MS);

    const late = createGame({ seed: 2115, autoSpawn: false });
    isolateEliteDirector(late);
    late.timeMs = ELITE_LATE_TIME_MS;
    late.nextEliteMs = ELITE_LATE_TIME_MS;
    tickSpawnDirector(late, FIXED_DT);
    expect(livingElites(late)).toHaveLength(1);
    expect(late.nextEliteMs).toBe(ELITE_LATE_TIME_MS + ELITE_INTERVAL_LATE_MS);

    const earlyUnlock = createGame({ seed: 2116, autoSpawn: false });
    isolateEliteDirector(earlyUnlock);
    earlyUnlock.timeMs = 20_000;
    earlyUnlock.nextEliteMs = 20_000;
    tickSpawnDirector(earlyUnlock, FIXED_DT);
    expect(livingElites(earlyUnlock)).toHaveLength(1);
    expect(livingElites(earlyUnlock)[0]?.defId).toBe(SCRAP_DRONE_ENEMY_ID);
  });

  it("gèle le timer d'Élite pendant paused, levelup, gameover et victory", () => {
    const paused = createGame({ seed: 2117, autoSpawn: true });
    isolateEliteDirector(paused);
    paused.timeMs = ELITE_FIRST_SPAWN_MS;
    paused.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    expect(togglePause(paused)).toBe(true);
    stepGame(paused, idle(), FIXED_DT);
    expect(paused.status).toBe("paused");
    expect(livingElites(paused)).toHaveLength(0);
    expect(paused.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS);
    expect(paused.timeMs).toBe(ELITE_FIRST_SPAWN_MS);

    const leveling = createGame({ seed: 2118, autoSpawn: true });
    isolateEliteDirector(leveling);
    leveling.timeMs = ELITE_FIRST_SPAWN_MS;
    leveling.nextEliteMs = ELITE_FIRST_SPAWN_MS + 5000;
    leveling.gems.push({ id: 99, x: 0, y: 0, value: 40, radius: 6 });
    stepGame(leveling, idle(), FIXED_DT);
    expect(leveling.status).toBe("levelup");
    const nextEliteMs = leveling.nextEliteMs;
    const eliteCount = livingElites(leveling).length;
    stepGame(leveling, idle(), FIXED_DT);
    expect(leveling.status).toBe("levelup");
    expect(livingElites(leveling)).toHaveLength(eliteCount);
    expect(leveling.nextEliteMs).toBe(nextEliteMs);

    const over = createGame({ seed: 2119, autoSpawn: true });
    isolateEliteDirector(over);
    over.timeMs = ELITE_FIRST_SPAWN_MS;
    over.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    over.status = "gameover";
    stepGame(over, idle(), FIXED_DT);
    expect(livingElites(over)).toHaveLength(0);
    expect(over.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS);

    const victory = createGame({ seed: 2120, autoSpawn: true });
    isolateEliteDirector(victory);
    victory.timeMs = ELITE_FIRST_SPAWN_MS;
    victory.nextEliteMs = ELITE_FIRST_SPAWN_MS;
    victory.status = "victory";
    stepGame(victory, idle(), FIXED_DT);
    expect(livingElites(victory)).toHaveLength(0);
    expect(victory.nextEliteMs).toBe(ELITE_FIRST_SPAWN_MS);
  });

  it("récompense le kill d'Élite avec XP ×5, maîtrise ×4 et 16 Scraps décalés de la gemme", () => {
    const game = createGame({ seed: 2121, autoSpawn: false });
    const hunter = ENEMIES.scrapDrone;
    expect(hunter).toBeDefined();
    if (!hunter) {
      return;
    }
    const elite = spawnElite(game, SCRAP_DRONE_ENEMY_ID, 220, 0);
    expect(elite).not.toBeNull();
    if (!elite) {
      return;
    }
    elite.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.kills).toBe(1);
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(hunter.xp * ELITE_XP_MULTIPLIER);
    expect(game.masteryXpGained.pulse).toBe(
      masteryXpForEnemy(SCRAP_DRONE_ENEMY_ID) * ELITE_MASTERY_XP_MULTIPLIER,
    );
    expect(game.chassisMasteryXpGained).toBe(
      masteryXpForEnemy(SCRAP_DRONE_ENEMY_ID) * ELITE_MASTERY_XP_MULTIPLIER,
    );
    expect(game.scrapDrops).toHaveLength(1);
    expect(game.scrapDrops[0]?.value).toBe(ELITE_GUARANTEED_SCRAPS);
    const gem = game.gems[0];
    const scrap = game.scrapDrops[0];
    expect(gem).toBeDefined();
    expect(scrap).toBeDefined();
    if (!gem || !scrap) {
      return;
    }
    const scrapDist = Math.hypot(scrap.x - gem.x, scrap.y - gem.y);
    expect(scrapDist).toBeGreaterThanOrEqual(LOOT_SPREAD_MIN_PX);
    expect(scrapDist).toBeLessThanOrEqual(LOOT_SPREAD_MAX_PX);
    expect(scrapDist).toBeGreaterThanOrEqual(GEM_RADIUS + SCRAP_RADIUS);

    const shooterGame = createGame({ seed: 2122, autoSpawn: false });
    const shooterElite = spawnElite(shooterGame, SHOOTER_ENEMY_ID, 220, 0);
    expect(shooterElite).not.toBeNull();
    if (!shooterElite) {
      return;
    }
    shooterElite.hp = 0;
    stepGame(shooterGame, idle(), FIXED_DT);
    expect(shooterGame.gems[0]?.value).toBe((ENEMIES.shooter?.xp ?? 0) * ELITE_XP_MULTIPLIER);
    expect(shooterGame.scrapDrops[0]?.value).toBe(ELITE_GUARANTEED_SCRAPS);
    expect(shooterGame.masteryXpGained.pulse).toBe(
      masteryXpForEnemy(SHOOTER_ENEMY_ID) * ELITE_MASTERY_XP_MULTIPLIER,
    );
  });
});
