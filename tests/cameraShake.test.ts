import { describe, expect, it } from "vitest";
import { CAMERA_SHAKE_MAX_PX, CAMERA_SHAKE_MIN_PX, CAMERA_SHAKE_MS } from "../src/data";
import { cameraShakeOffset } from "../src/engine/fx";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

describe("shake d'écran au hit joueur", () => {
  it("déclenche un shake plafonné, avec offsets qui changent", () => {
    const game = createGame({ seed: 910, autoSpawn: false });
    game.weapons = [];
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.cameraShake.amplitude).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    expect(game.cameraShake.remainingMs).toBe(CAMERA_SHAKE_MS);
    const first = cameraShakeOffset(game);
    expect(Math.hypot(first.x, first.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);
    expect(Math.hypot(first.x, first.y)).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX - 1e-6);

    const samples: Array<{ x: number; y: number }> = [first];
    const steps = Math.ceil(CAMERA_SHAKE_MS / (FIXED_DT * 1000)) + 1;
    for (let i = 0; i < steps; i += 1) {
      stepGame(game, idle(), FIXED_DT);
      const offset = cameraShakeOffset(game);
      expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);
      samples.push(offset);
    }
    expect(game.cameraShake.remainingMs).toBe(0);
    expect(cameraShakeOffset(game)).toEqual({ x: 0, y: 0 });
    const moved = samples.some(
      (sample, index) =>
        index > 0 && (sample.x !== samples[index - 1]?.x || sample.y !== samples[index - 1]?.y),
    );
    expect(moved).toBe(true);
  });

  it("rafraîchit le shake sans l'empiler au-delà du plafond", () => {
    const game = createGame({ seed: 913, autoSpawn: false });
    game.weapons = [];
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    const firstAmp = game.cameraShake.amplitude;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    expect(game.cameraShake.amplitude).toBeGreaterThanOrEqual(firstAmp);
  });

  it("n'applique aucun shake pendant le dash, en F1, en pause ou au game over", () => {
    const dashGame = createGame({ seed: 911, autoSpawn: false });
    dashGame.weapons = [];
    spawnEnemy(dashGame, "scrapDrone", 0, 0);
    stepGame(dashGame, idle(true), FIXED_DT);
    expect(dashGame.player.dashing).toBe(true);
    expect(dashGame.cameraShake.remainingMs).toBe(0);
    expect(cameraShakeOffset(dashGame)).toEqual({ x: 0, y: 0 });

    const inv = createGame({ seed: 912, autoSpawn: false });
    inv.weapons = [];
    inv.invincible = true;
    spawnEnemy(inv, "scrapDrone", 0, 0);
    stepGame(inv, idle(), FIXED_DT);
    expect(inv.cameraShake.remainingMs).toBe(0);
    expect(cameraShakeOffset(inv)).toEqual({ x: 0, y: 0 });

    const paused = createGame({ seed: 914, autoSpawn: false });
    paused.weapons = [];
    spawnEnemy(paused, "scrapDrone", 0, 0);
    stepGame(paused, idle(), FIXED_DT);
    expect(paused.cameraShake.remainingMs).toBeGreaterThan(0);
    expect(togglePause(paused)).toBe(true);
    expect(paused.status).toBe("paused");

    const dead = createGame({ seed: 915, autoSpawn: false });
    dead.weapons = [];
    dead.player.hp = 4;
    spawnEnemy(dead, "scrapDrone", 0, 0);
    stepGame(dead, idle(), FIXED_DT);
    expect(dead.status).toBe("gameover");
    expect(dead.cameraShake.remainingMs).toBe(0);
    expect(cameraShakeOffset(dead)).toEqual({ x: 0, y: 0 });
  });
});
