import { describe, expect, it } from "vitest";
import {
  CAMERA_SHAKE_MAX_PX,
  CAMERA_SHAKE_MS,
  DAMAGE_POPUP_LIFE_MS,
  HIT_TINT_MS,
  MAX_COMBAT_POPUPS,
  MAX_DEATH_SHARDS,
} from "../src/data";
import {
  cameraShakeOffset,
  formatFxNumber,
  noteEnemyHit,
  notePlayerHit,
  spawnDeathShards,
  updateCombatFx,
} from "../src/engine/fx";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";

function idle() {
  return { x: 0, y: 0 };
}

describe("FX de combat", () => {
  it("génère une teinte de hit, un nombre de dégâts et des éclats de mort", () => {
    const game = createGame({ seed: 51, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 40, 0);
    noteEnemyHit(game, enemy, 16);
    expect(enemy.hitFlashMs).toBe(HIT_TINT_MS);
    expect(game.popups).toHaveLength(1);
    expect(game.popups[0]?.kind).toBe("damage");
    expect(game.popups[0]?.value).toBe(16);
    expect(game.popups[0]?.lifeMs).toBe(DAMAGE_POPUP_LIFE_MS);

    spawnDeathShards(game, enemy);
    expect(game.shards.length).toBeGreaterThanOrEqual(3);
    expect(game.shards.length).toBeLessThanOrEqual(5);
    expect(game.shards.every((shard) => shard.color === 0xff_4d_6d)).toBe(true);
  });

  it("plafonne les nombres de dégâts et les éclats", () => {
    const game = createGame({ seed: 52, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 40, 0);
    for (let i = 0; i < MAX_COMBAT_POPUPS + 20; i += 1) {
      noteEnemyHit(game, enemy, 8 + i);
    }
    expect(game.popups.length).toBe(MAX_COMBAT_POPUPS);

    for (let i = 0; i < 40; i += 1) {
      spawnDeathShards(game, enemy);
    }
    expect(game.shards.length).toBeLessThanOrEqual(MAX_DEATH_SHARDS);
  });

  it("borne et amortit le micro-shake même après plusieurs hits", () => {
    const game = createGame({ seed: 53, autoSpawn: false });
    notePlayerHit(game);
    notePlayerHit(game);
    notePlayerHit(game);
    expect(game.cameraShake.amplitude).toBe(CAMERA_SHAKE_MAX_PX);
    expect(game.cameraShake.remainingMs).toBe(CAMERA_SHAKE_MS);
    const first = cameraShakeOffset(game);
    expect(Math.hypot(first.x, first.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);

    const steps = Math.ceil(CAMERA_SHAKE_MS / (FIXED_DT * 1000)) + 1;
    for (let i = 0; i < steps; i += 1) {
      updateCombatFx(game, FIXED_DT);
      const offset = cameraShakeOffset(game);
      expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);
    }
    expect(game.cameraShake.remainingMs).toBe(0);
    expect(cameraShakeOffset(game)).toEqual({ x: 0, y: 0 });
  });

  it("gèle nombres, éclats et shake pendant la pause", () => {
    const game = createGame({ seed: 54, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 80, 0);
    noteEnemyHit(game, enemy, 16);
    spawnDeathShards(game, enemy);
    notePlayerHit(game);
    expect(togglePause(game)).toBe(true);

    const snapshot = {
      popupLife: game.popups[0]?.lifeMs,
      popupY: game.popups[0]?.y,
      shardLife: game.shards[0]?.lifeMs,
      shardX: game.shards[0]?.x,
      shake: game.cameraShake.remainingMs,
    };
    stepGame(game, idle(), FIXED_DT);
    expect(game.popups[0]?.lifeMs).toBe(snapshot.popupLife);
    expect(game.popups[0]?.y).toBe(snapshot.popupY);
    expect(game.shards[0]?.lifeMs).toBe(snapshot.shardLife);
    expect(game.shards[0]?.x).toBe(snapshot.shardX);
    expect(game.cameraShake.remainingMs).toBe(snapshot.shake);
  });

  it("formate les nombres de combat en entiers propres", () => {
    expect(formatFxNumber(16)).toBe("16");
    expect(formatFxNumber(15.6)).toBe("16");
    expect(formatFxNumber(3.4499999999999997)).toBe("3");
    expect(formatFxNumber(Number.NaN)).toBe("0");
  });

  it("déclenche le feedback joueur au contact sans empiler le shake", () => {
    const game = createGame({ seed: 55, autoSpawn: false });
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hitFlashMs).toBeGreaterThan(0);
    expect(game.player.hitFlashMs).toBeLessThanOrEqual(HIT_TINT_MS);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
  });

  it("remet le shake à zéro quand l'exo-squelette tombe à 0 PV", () => {
    const game = createGame({ seed: 56, autoSpawn: false });
    game.player.hp = 4;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("gameover");
    expect(game.cameraShake.remainingMs).toBe(0);
    expect(game.cameraShake.amplitude).toBe(0);
  });
});
