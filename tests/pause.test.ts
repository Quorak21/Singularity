import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";

function idle() {
  return { x: 0, y: 0 };
}

describe("pause Tab", () => {
  it("bascule playing ↔ paused et ignore titre logique, level-up, game over et victoire", () => {
    const game = createGame({ seed: 21, autoSpawn: false });
    expect(togglePause(game)).toBe(true);
    expect(game.status).toBe("paused");
    expect(togglePause(game)).toBe(true);
    expect(game.status).toBe("playing");

    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("levelup");
    expect(togglePause(game)).toBe(false);
    expect(game.status).toBe("levelup");

    const over = createGame({ seed: 22, autoSpawn: false });
    over.status = "gameover";
    expect(togglePause(over)).toBe(false);
    expect(over.status).toBe("gameover");

    const victory = createGame({ seed: 24, autoSpawn: false });
    victory.status = "victory";
    expect(togglePause(victory)).toBe(false);
    expect(victory.status).toBe("victory");
  });

  it("gèle simulation, timers et FX comme le level-up", () => {
    const game = createGame({ seed: 23, autoSpawn: true });
    const enemy = spawnEnemy(game, "scrapDrone", 140, 0);
    game.projectiles.push({
      id: 40,
      x: 20,
      y: 0,
      vx: 100,
      vy: 0,
      damage: 1,
      radius: 4,
      lifeMs: 400,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    game.fx.push({
      id: 7,
      x: 0,
      y: 0,
      lifeMs: 200,
      maxLifeMs: 200,
      kind: "hit",
      radius: 10,
      color: 0xff_4d_6d,
      dirX: 0,
      dirY: 0,
    });
    game.popups.push({
      id: 11,
      x: 0,
      y: 0,
      value: 12,
      lifeMs: 300,
      maxLifeMs: 450,
      kind: "damage",
    });
    game.shards.push({
      id: 12,
      x: 4,
      y: 0,
      vx: 20,
      vy: 0,
      lifeMs: 160,
      maxLifeMs: 180,
      color: 0xff_4d_6d,
      size: 3,
    });
    game.cameraShake.remainingMs = 80;
    game.cameraShake.amplitude = 3.5;
    game.chains.push({
      id: 8,
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      lifeMs: 150,
      maxLifeMs: 150,
      color: 0x6a_f0_ff,
    });
    game.lasers.push({
      id: 9,
      x1: 0,
      y1: 0,
      x2: 40,
      y2: 0,
      width: 7,
      lifeMs: 140,
      maxLifeMs: 140,
      color: 0xff_ff_ff,
    });
    game.jammerZones.push({
      id: 10,
      x: 30,
      y: 0,
      radius: 40,
      phase: "telegraph",
      remainingMs: 500,
      telegraphMaxMs: 500,
      durationMs: 5000,
      tickDamage: 8,
      tickIntervalMs: 500,
      slowFactor: 0.75,
      color: 0xb6_ff_3d,
    });
    game.player.dashTrail.push({ x: 0, y: 0, lifeMs: 180, maxLifeMs: 180 });
    game.player.dashCooldownMs = 900;
    game.nanorepairDropCooldownMs = 400;
    enemy.telegraphMs = 300;
    enemy.contactCooldownMs = 420;

    expect(togglePause(game)).toBe(true);
    const snapshot = {
      timeMs: game.timeMs,
      enemyX: enemy.x,
      projectileX: game.projectiles[0]?.x,
      projectileLife: game.projectiles[0]?.lifeMs,
      fxLife: game.fx[0]?.lifeMs,
      popupLife: game.popups[0]?.lifeMs,
      shardLife: game.shards[0]?.lifeMs,
      shardX: game.shards[0]?.x,
      shakeMs: game.cameraShake.remainingMs,
      chainLife: game.chains[0]?.lifeMs,
      laserLife: game.lasers[0]?.lifeMs,
      zoneLife: game.jammerZones[0]?.remainingMs,
      trailLife: game.player.dashTrail[0]?.lifeMs,
      dashCooldown: game.player.dashCooldownMs,
      lootCooldown: game.nanorepairDropCooldownMs,
      telegraph: enemy.telegraphMs,
      contactCooldown: enemy.contactCooldownMs,
      spawnBudget: game.spawnBudget,
      enemies: game.enemies.length,
    };

    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);

    expect(game.timeMs).toBe(snapshot.timeMs);
    expect(enemy.x).toBe(snapshot.enemyX);
    expect(game.projectiles[0]?.x).toBe(snapshot.projectileX);
    expect(game.projectiles[0]?.lifeMs).toBe(snapshot.projectileLife);
    expect(game.fx[0]?.lifeMs).toBe(snapshot.fxLife);
    expect(game.popups[0]?.lifeMs).toBe(snapshot.popupLife);
    expect(game.shards[0]?.lifeMs).toBe(snapshot.shardLife);
    expect(game.shards[0]?.x).toBe(snapshot.shardX);
    expect(game.cameraShake.remainingMs).toBe(snapshot.shakeMs);
    expect(game.chains[0]?.lifeMs).toBe(snapshot.chainLife);
    expect(game.lasers[0]?.lifeMs).toBe(snapshot.laserLife);
    expect(game.jammerZones[0]?.remainingMs).toBe(snapshot.zoneLife);
    expect(game.player.dashTrail[0]?.lifeMs).toBe(snapshot.trailLife);
    expect(game.player.dashCooldownMs).toBe(snapshot.dashCooldown);
    expect(game.nanorepairDropCooldownMs).toBe(snapshot.lootCooldown);
    expect(enemy.telegraphMs).toBe(snapshot.telegraph);
    expect(enemy.contactCooldownMs).toBe(snapshot.contactCooldown);
    expect(game.spawnBudget).toBe(snapshot.spawnBudget);
    expect(game.enemies.length).toBe(snapshot.enemies);
    expect(game.player.dashing).toBe(false);
    expect(game.player.x).toBe(0);
  });
});
