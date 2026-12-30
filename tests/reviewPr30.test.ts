import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_ORBITAL_RADIUS,
  BIG_BOSS_ORBITAL_TELEGRAPH_MS,
  DASH,
  ENEMIES,
  LIGHTNING_STRIKE_RADIUS,
  LIGHTNING_TELEGRAPH_MS,
  SCRAP_CHEST_INTERACT_RADIUS,
  masteryXpRequiredForLevel,
} from "../src/data";
import { segmentAabbEntryT } from "../src/engine/collision";
import { startDynamicEvent } from "../src/engine/events";
import { FIXED_DT } from "../src/engine/loop";
import { clipSegmentAgainstObstacles, hasClearObstaclePath } from "../src/engine/obstacles";
import {
  createGame,
  spawnBigBoss,
  spawnEnemy,
  stepGame,
} from "../src/engine/simulation";
import { migrateSave } from "../src/save/storage";
import type { GameState, ObstacleState } from "../src/engine/types";

function idle(dash = false, interact = false) {
  return { x: 0, y: 0, dash, interact };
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

describe("PR 30 — review et stabilisation", () => {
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

  it("n'ouvre pas un coffre à Scraps à travers un obstacle", () => {
    const game = createGame({ seed: 3002, autoSpawn: false });
    isolate(game);
    const chest = game.chests[0];
    expect(chest).toBeDefined();
    if (!chest) {
      return;
    }
    game.player.x = chest.x - 40;
    game.player.y = chest.y;
    game.obstacles = [wall(chest.x - 20, chest.y, 8, 36)];
    game.scraps = 25;
    const reach = game.player.radius + SCRAP_CHEST_INTERACT_RADIUS + chest.radius;
    expect(Math.hypot(game.player.x - chest.x, game.player.y - chest.y)).toBeLessThan(reach);
    stepGame(game, idle(false, true), FIXED_DT);
    expect(game.chestsOpened).toBe(0);
    expect(game.scraps).toBe(25);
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

  it("privilégie la défaite si l'exo-squelette tombe à 0 PV sur le tick de mort du Noyau Oméga", () => {
    const game = createGame({ seed: 3004, autoSpawn: false });
    isolate(game);
    game.player.hp = 4;
    game.player.maxHp = 100;
    const boss = spawnBigBoss(game, 260, 0);
    expect(boss).not.toBeNull();
    if (!boss) {
      return;
    }
    boss.hp = 0;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(0);
    expect(game.status).toBe("gameover");
  });

  it("déclenche la victoire à la mort du Noyau Oméga si l'exo-squelette survit", () => {
    const game = createGame({ seed: 3005, autoSpawn: false });
    isolate(game);
    const boss = spawnBigBoss(game, 260, 0);
    expect(boss).not.toBeNull();
    if (!boss) {
      return;
    }
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("victory");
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

  it("durcit la sauvegarde : IDs connus, XP plafonnée, palier borné", () => {
    const loaded = migrateSave({
      schemaVersion: 1,
      stats: { runs: 1e20, kills: 4, bestTimeMs: 1200 },
      weapons: {
        pulse: { xp: 1e15, level: 1, overclockXp: 0 },
        junkWeapon: { xp: 9, level: 9, overclockXp: 9 },
        constructor: { xp: 3, level: 3, overclockXp: 0 },
      },
      chassis: {
        prototype: { xp: 1e15, level: 1 },
        unknownChassis: { xp: 8, level: 8 },
      },
      account: { highestUnlockedTier: 999, selectedTier: 2 },
    });
    expect(loaded.stats.runs).toBe(Number.MAX_SAFE_INTEGER);
    expect(loaded.weapons.pulse).toEqual({
      xp: masteryXpRequiredForLevel(1) - 1,
      level: 1,
      overclockXp: 0,
    });
    expect(loaded.weapons.junkWeapon).toBeUndefined();
    expect(Object.hasOwn(loaded.weapons, "constructor")).toBe(false);
    expect(Object.hasOwn(loaded.weapons, "junkWeapon")).toBe(false);
    expect(loaded.chassis.prototype?.xp).toBe(masteryXpRequiredForLevel(1) - 1);
    expect(loaded.chassis.unknownChassis).toBeUndefined();
    expect(loaded.account.highestUnlockedTier).toBe(2);
    expect(loaded.account.selectedTier).toBe(2);
    expect(Object.getPrototypeOf(loaded.weapons)).toBe(Object.prototype);
    expect(ENEMIES.sniper?.laser?.beamDamage).toBeGreaterThan(0);
  });
});
