import { describe, expect, it } from "vitest";
import {
  DAMAGE_POPUP_LIFE_MS,
  HIT_TINT_MS,
  MAX_COMBAT_POPUPS,
  MAX_DEATH_SHARDS,
  CAMERA_SHAKE_MAX_PX,
  CAMERA_SHAKE_MIN_PX,
  CAMERA_SHAKE_MS,
  PLAYER_HIT_KNOCK_MAX_PX,
  PLAYER_HIT_KNOCK_MS,
  PLAYER_HIT_TINT_MS,
  PLAYER_HURT_POPUP_LIFE_MS,
} from "../src/data";
import {
  cameraShakeOffset,
  formatExoMasteryPopup,
  formatFxNumber,
  noteEnemyHit,
  notePlayerHit,
  playerHitFade,
  playerHitKnockOffset,
  playerHitShakeAmplitude,
  spawnDeathShards,
  spawnExoMasteryLevelFx,
  updateCombatFx,
} from "../src/engine/fx";
import { FIXED_DT } from "../src/engine/loop";
import {
  chassisAtMasteryCap,
  refreshLiveMasteryBonuses,
} from "../src/engine/mastery";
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

  it("borne et amortit le recul de l'exo même après plusieurs hits", () => {
    const game = createGame({ seed: 53, autoSpawn: false });
    notePlayerHit(game, 8);
    const remainingAfterFirst = game.playerKnock.remainingMs;
    notePlayerHit(game, 8);
    notePlayerHit(game, 8);
    expect(game.playerKnock.amplitude).toBe(PLAYER_HIT_KNOCK_MAX_PX);
    expect(game.playerKnock.remainingMs).toBe(remainingAfterFirst);
    expect(game.playerKnock.remainingMs).toBe(PLAYER_HIT_KNOCK_MS);
    expect(playerHitFade(game.player.hitFlashMs)).toBe(1);
    const first = playerHitKnockOffset(game);
    expect(Math.hypot(first.x, first.y)).toBeLessThanOrEqual(PLAYER_HIT_KNOCK_MAX_PX + 1e-6);

    const steps = Math.ceil(PLAYER_HIT_KNOCK_MS / (FIXED_DT * 1000)) + 1;
    for (let i = 0; i < steps; i += 1) {
      updateCombatFx(game, FIXED_DT);
      const offset = playerHitKnockOffset(game);
      expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(PLAYER_HIT_KNOCK_MAX_PX + 1e-6);
    }
    expect(game.playerKnock.remainingMs).toBe(0);
    expect(playerHitKnockOffset(game)).toEqual({ x: 0, y: 0 });
  });

  it("plafonne le shake caméra et le rafraîchit sans l'empiler", () => {
    const game = createGame({ seed: 63, autoSpawn: false });
    expect(playerHitShakeAmplitude(8, 100)).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX);
    expect(playerHitShakeAmplitude(80, 100)).toBe(CAMERA_SHAKE_MAX_PX);
    notePlayerHit(game, 8);
    const firstAmp = game.cameraShake.amplitude;
    expect(firstAmp).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX);
    expect(firstAmp).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    notePlayerHit(game, 8);
    notePlayerHit(game, 40);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    expect(game.cameraShake.amplitude).toBeGreaterThanOrEqual(firstAmp);
    expect(game.cameraShake.remainingMs).toBe(CAMERA_SHAKE_MS);
    const offset = cameraShakeOffset(game);
    expect(Math.hypot(offset.x, offset.y)).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX + 1e-6);
  });

  it("gèle nombres, éclats et shake pendant la pause", () => {
    const game = createGame({ seed: 54, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 80, 0);
    noteEnemyHit(game, enemy, 16);
    spawnDeathShards(game, enemy);
    notePlayerHit(game, 12);
    expect(togglePause(game)).toBe(true);

    const snapshot = {
      popupLife: game.popups.find((popup) => popup.kind === "hurt")?.lifeMs,
      popupY: game.popups.find((popup) => popup.kind === "hurt")?.y,
      shardLife: game.shards[0]?.lifeMs,
      shardX: game.shards[0]?.x,
      shake: game.cameraShake.remainingMs,
      knock: game.playerKnock.remainingMs,
      hitFlash: game.player.hitFlashMs,
    };
    stepGame(game, idle(), FIXED_DT);
    expect(game.popups.find((popup) => popup.kind === "hurt")?.lifeMs).toBe(snapshot.popupLife);
    expect(game.popups.find((popup) => popup.kind === "hurt")?.y).toBe(snapshot.popupY);
    expect(game.shards[0]?.lifeMs).toBe(snapshot.shardLife);
    expect(game.shards[0]?.x).toBe(snapshot.shardX);
    expect(game.cameraShake.remainingMs).toBe(snapshot.shake);
    expect(game.playerKnock.remainingMs).toBe(snapshot.knock);
    expect(game.player.hitFlashMs).toBe(snapshot.hitFlash);
  });

  it("formate les nombres de combat en entiers propres", () => {
    expect(formatFxNumber(16)).toBe("16");
    expect(formatFxNumber(15.6)).toBe("16");
    expect(formatFxNumber(3.4499999999999997)).toBe("3");
    expect(formatFxNumber(Number.NaN)).toBe("0");
    expect(formatExoMasteryPopup()).toBe("LVL UP");
  });

  it("déclenche le feedback joueur au contact sans empiler le recul", () => {
    const game = createGame({ seed: 55, autoSpawn: false });
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hitFlashMs).toBe(PLAYER_HIT_TINT_MS);
    expect(playerHitFade(game.player.hitFlashMs)).toBe(1);
    expect(game.playerKnock.amplitude).toBeLessThanOrEqual(PLAYER_HIT_KNOCK_MAX_PX);
    expect(game.cameraShake.amplitude).toBeGreaterThanOrEqual(CAMERA_SHAKE_MIN_PX);
    expect(game.cameraShake.amplitude).toBeLessThanOrEqual(CAMERA_SHAKE_MAX_PX);
    expect(game.popups.some((popup) => popup.kind === "hurt" && popup.value === 10)).toBe(true);
    expect(game.popups.find((popup) => popup.kind === "hurt")?.maxLifeMs).toBe(PLAYER_HURT_POPUP_LIFE_MS);
  });

  it("fusionne les hits empilés sans relancer la teinte comme un clignotement", () => {
    const game = createGame({ seed: 62, autoSpawn: false });
    notePlayerHit(game, 10);
    updateCombatFx(game, FIXED_DT);
    const faded = game.player.hitFlashMs;
    expect(faded).toBeLessThan(PLAYER_HIT_TINT_MS);
    expect(playerHitFade(faded)).toBe(1);
    notePlayerHit(game, 7);
    expect(game.player.hitFlashMs).toBe(PLAYER_HIT_TINT_MS);
    expect(playerHitFade(game.player.hitFlashMs)).toBe(1);
    const hurt = game.popups.filter((popup) => popup.kind === "hurt");
    expect(hurt).toHaveLength(1);
    expect(hurt[0]?.value).toBe(17);
  });

  it("remet le shake à zéro quand l'exo-squelette tombe à 0 PV", () => {
    const game = createGame({ seed: 56, autoSpawn: false });
    game.player.hp = 4;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("gameover");
    expect(game.cameraShake.remainingMs).toBe(0);
    expect(game.cameraShake.amplitude).toBe(0);
    expect(game.playerKnock.remainingMs).toBe(0);
    expect(game.playerKnock.amplitude).toBe(0);
  });

  it("signale uniquement la montée de niveau persistant de l'exo-squelette", () => {
    const exoGame = createGame({
      seed: 57,
      autoSpawn: false,
      chassisMastery: {
        prototype: { xp: 72, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: 0, level: 1 },
      },
    });
    const exoEnemy = spawnEnemy(exoGame, "scrapDrone", 220, 0);
    exoEnemy.hp = 0;
    stepGame(exoGame, idle(), FIXED_DT);
    expect(exoGame.chassisMastery.prototype?.level).toBe(2);
    expect(exoGame.fx.some((burst) => burst.kind === "exoMastery")).toBe(true);
    expect(exoGame.popups.some((popup) => popup.kind === "exo" && popup.value === 2)).toBe(true);
    expect(formatExoMasteryPopup()).toBe("LVL UP");
    expect(exoGame.popups.find((popup) => popup.kind === "exo")?.maxLifeMs).toBe(1200);

    const weaponGame = createGame({
      seed: 58,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 72, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    const weaponEnemy = spawnEnemy(weaponGame, "scrapDrone", 220, 0);
    weaponEnemy.hp = 0;
    stepGame(weaponGame, idle(), FIXED_DT);
    expect(weaponGame.weaponMastery.pulse?.level).toBe(2);
    expect(weaponGame.chassisMastery.prototype?.level).toBe(1);
    expect(weaponGame.fx.some((burst) => burst.kind === "exoMastery")).toBe(false);
    expect(weaponGame.popups.some((popup) => popup.kind === "exo")).toBe(false);

    const cheatGame = createGame({ seed: 59, autoSpawn: false });
    refreshLiveMasteryBonuses(
      cheatGame,
      cheatGame.weaponMastery,
      chassisAtMasteryCap(cheatGame.chassisMastery),
    );
    expect(cheatGame.chassisMastery.prototype?.level).toBe(100);
    expect(cheatGame.fx.some((burst) => burst.kind === "exoMastery")).toBe(false);
    expect(cheatGame.popups.some((popup) => popup.kind === "exo")).toBe(false);
  });

  it("gèle le cue d'exo-squelette pendant la pause et ignore un spawn hors run active", () => {
    const game = createGame({ seed: 60, autoSpawn: false });
    spawnExoMasteryLevelFx(game, 4);
    expect(game.fx.some((burst) => burst.kind === "exoMastery")).toBe(true);
    expect(togglePause(game)).toBe(true);
    const ringLife = game.fx.find((burst) => burst.kind === "exoMastery")?.lifeMs;
    const popupLife = game.popups.find((popup) => popup.kind === "exo")?.lifeMs;
    stepGame(game, idle(), FIXED_DT);
    expect(game.fx.find((burst) => burst.kind === "exoMastery")?.lifeMs).toBe(ringLife);
    expect(game.popups.find((popup) => popup.kind === "exo")?.lifeMs).toBe(popupLife);

    const pausedSpawn = createGame({ seed: 61, autoSpawn: false });
    pausedSpawn.status = "paused";
    spawnExoMasteryLevelFx(pausedSpawn, 5);
    expect(pausedSpawn.fx).toHaveLength(0);
    expect(pausedSpawn.popups).toHaveLength(0);
  });
});
