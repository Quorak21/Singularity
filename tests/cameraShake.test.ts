import { describe, expect, it } from "vitest";
import { CAMERA_SHAKE_MAX_PX, CAMERA_SHAKE_MIN_PX } from "../src/data";
import { cameraShakeOffset } from "../src/engine/fx";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

describe("shake caméra au hit joueur", () => {
  it("déclenche un shake léger et plafonné au contact", () => {
    const game = createGame({ seed: 910, autoSpawn: false });
    game.weapons = [];
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.cameraShake.amplitude).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    const offset = cameraShakeOffset(game);
    expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);
  });

  it("n'applique aucun shake pendant le dash ou en F1", () => {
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
  });
});
