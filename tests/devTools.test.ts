import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, spawnEnemyNearPlayer, stepGame } from "../src/engine/simulation";
import type { GameState, LaserBeam } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false };
}

function laserBeams(game: GameState): Array<LaserBeam> {
  return game.lasers;
}

function stepUntil(game: GameState, predicate: () => boolean, maxSteps: number): boolean {
  for (let i = 0; i < maxSteps; i += 1) {
    if (predicate()) {
      return true;
    }
    stepGame(game, idle(), FIXED_DT);
  }
  return predicate();
}

describe("outils dev", () => {
  it("n'inflige aucun dégât de contact, projectile ou laser en mode invincible", () => {
    const contactGame = createGame({ seed: 201, autoSpawn: false });
    contactGame.weapons = [];
    contactGame.invincible = true;
    spawnEnemy(contactGame, "scrapDrone", 0, 0);
    const contactHp = contactGame.player.hp;
    stepGame(contactGame, idle(), FIXED_DT);
    expect(contactGame.player.hp).toBe(contactHp);
    expect(contactGame.status).toBe("playing");

    const shotGame = createGame({ seed: 202, autoSpawn: false });
    shotGame.weapons = [];
    shotGame.invincible = true;
    const shooter = ENEMIES.shooter;
    expect(shooter?.ranged).toBeDefined();
    shotGame.projectiles.push({
      id: 901,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      damage: shooter?.ranged?.projectileDamage ?? 12,
      radius: shooter?.ranged?.projectileRadius ?? 7,
      lifeMs: 800,
      color: shooter?.ranged?.projectileColor ?? 0xff_4a_d2,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
    });
    const shotHp = shotGame.player.hp;
    stepGame(shotGame, idle(), FIXED_DT);
    expect(shotGame.player.hp).toBe(shotHp);

    const laserGame = createGame({ seed: 203, autoSpawn: false });
    laserGame.weapons = [];
    laserGame.invincible = true;
    const sniper = ENEMIES.sniper;
    expect(sniper?.laser).toBeDefined();
    spawnEnemy(laserGame, "sniper", sniper?.laser?.preferredRange ?? 370, 0);
    const laserHp = laserGame.player.hp;
    const fired = stepUntil(laserGame, () => laserBeams(laserGame).length > 0, 180);
    expect(fired).toBe(true);
    expect(laserGame.player.hp).toBe(laserHp);
    expect(laserGame.status).toBe("playing");
  });

  it("fait spawn manuel d'une unité par ID près du joueur", () => {
    const game = createGame({ seed: 204, autoSpawn: false });
    game.weapons = [];

    for (const enemyId of Object.keys(ENEMIES)) {
      const before = game.enemies.length;
      const spawned = spawnEnemyNearPlayer(game, enemyId);
      expect(game.enemies.length).toBe(before + 1);
      expect(spawned.defId).toBe(enemyId);
      const dist = Math.hypot(spawned.x - game.player.x, spawned.y - game.player.y);
      if (enemyId === "relay") {
        expect(dist).toBeGreaterThanOrEqual(319);
        expect(dist).toBeLessThanOrEqual(461);
      } else {
        expect(dist).toBeGreaterThan(game.player.radius + spawned.radius);
        expect(dist).toBeLessThan(280);
      }
    }
  });

  it("garde un spawn manuel à distance de l'exo-squelette près d'un mur", () => {
    const game = createGame({ seed: 205, autoSpawn: false });
    game.weapons = [];
    game.player.x = 1400 - game.player.radius;
    const spawned = spawnEnemyNearPlayer(game, "scrapDrone");
    const dist = Math.hypot(spawned.x - game.player.x, spawned.y - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(game.player.radius + spawned.radius + 72);
  });
});
