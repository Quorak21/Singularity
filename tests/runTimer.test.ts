import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_ENEMY_ID,
  DEV_RUN_NEAR_END_MS,
  DEV_RUN_TIME_SKIP_MS,
  MINI_BOSS_TIME_MS,
  RUN_DURATION_MS,
  RUN_TIME_CAP_BUFFER_MS,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import {
  createGame,
  isRunFrozen,
  jumpRunTimeToNearEnd,
  livingBigBoss,
  skipRunTime,
  spawnEnemy,
  stepGame,
  togglePause,
} from "../src/engine/simulation";
import { createDefaultSave } from "../src/save/schema";
import { applyRunMastery, applyRunResult } from "../src/save/storage";
import { formatRunTimerHud, runTimerProgress } from "../src/ui/format";

function idle() {
  return { x: 0, y: 0 };
}

function persistLikeMain(game: ReturnType<typeof createGame>) {
  let save = applyRunResult(createDefaultSave(), { kills: game.kills, timeMs: game.timeMs });
  save = applyRunMastery(save, game.weaponMastery, game.chassisMastery);
  return save;
}

describe("timer de run 20 min", () => {
  it("expose les constantes de durée et le jalon mini-boss", () => {
    expect(RUN_DURATION_MS).toBe(1_200_000);
    expect(MINI_BOSS_TIME_MS).toBe(600_000);
    expect(DEV_RUN_TIME_SKIP_MS).toBe(120_000);
    expect(DEV_RUN_NEAR_END_MS).toBe(1_190_000);
  });

  it("fait apparaître le Noyau Oméga à 20:00, puis passe en victoire à sa mort et sauve la maîtrise", () => {
    const game = createGame({ seed: 160, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.kills).toBe(1);
    expect(game.weaponMastery.pulse?.xp).toBeGreaterThan(0);
    expect(game.chassisMastery.prototype?.xp).toBeGreaterThan(0);

    game.timeMs = RUN_DURATION_MS - 1;
    stepGame(game, idle(), FIXED_DT);

    expect(game.status).toBe("playing");
    expect(game.timeMs).toBeGreaterThanOrEqual(RUN_DURATION_MS);
    expect(game.bigBossSpawned).toBe(true);
    expect(livingBigBoss(game)?.defId).toBe(BIG_BOSS_ENEMY_ID);
    expect(game.player.hp).toBeGreaterThan(0);

    const boss = livingBigBoss(game);
    expect(boss).not.toBeNull();
    if (!boss) {
      return;
    }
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
    game.cameraShake.remainingMs = 80;
    game.cameraShake.amplitude = 3.5;
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.status).toBe("victory");
    expect(game.player.hp).toBeGreaterThan(0);
    expect(isRunFrozen(game.status)).toBe(true);
    expect(game.cameraShake.remainingMs).toBe(0);
    expect(game.cameraShake.amplitude).toBe(0);

    const frozen = {
      timeMs: game.timeMs,
      playerX: game.player.x,
      fxLife: game.fx[0]?.lifeMs,
      enemies: game.enemies.length,
      spawnBudget: game.spawnBudget,
    };
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.status).toBe("victory");
    expect(game.timeMs).toBe(frozen.timeMs);
    expect(game.player.x).toBe(frozen.playerX);
    expect(game.fx[0]?.lifeMs).toBe(frozen.fxLife);
    expect(game.enemies.length).toBe(frozen.enemies);
    expect(game.spawnBudget).toBe(frozen.spawnBudget);
    expect(game.player.dashing).toBe(false);

    const save = persistLikeMain(game);
    expect(save.stats.runs).toBe(1);
    expect(save.stats.kills).toBe(2);
    expect(save.stats.bestTimeMs).toBeGreaterThanOrEqual(RUN_DURATION_MS);
    expect(save.weapons.pulse?.xp).toBe(game.weaponMastery.pulse?.xp);
    expect(save.chassis.prototype?.xp).toBe(game.chassisMastery.prototype?.xp);
  });

  it("privilégie la défaite si l'exo-squelette tombe à 0 PV sur le tick de 20:00", () => {
    const game = createGame({ seed: 161, autoSpawn: false });
    game.weapons = [];
    game.player.hp = 4;
    game.timeMs = RUN_DURATION_MS - 1;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);

    expect(game.player.hp).toBe(0);
    expect(game.status).toBe("gameover");
    expect(game.timeMs).toBeGreaterThanOrEqual(RUN_DURATION_MS);
    expect(togglePause(game)).toBe(false);
  });

  it("empêche la pause Tab pendant la victoire", () => {
    const game = createGame({ seed: 162, autoSpawn: false });
    game.timeMs = RUN_DURATION_MS;
    stepGame(game, idle(), FIXED_DT);
    const boss = livingBigBoss(game);
    expect(boss).not.toBeNull();
    if (!boss) {
      return;
    }
    boss.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("victory");
    expect(togglePause(game)).toBe(false);
    expect(game.status).toBe("victory");
  });

  it("avance de +2 min, plafonne à 19:59 puis déclenche proprement au cap", () => {
    const game = createGame({ seed: 163, autoSpawn: false });
    expect(skipRunTime(game)).toBe(true);
    expect(game.timeMs).toBe(DEV_RUN_TIME_SKIP_MS);
    expect(game.status).toBe("playing");

    game.timeMs = 18 * 60 * 1000;
    expect(skipRunTime(game)).toBe(true);
    expect(game.timeMs).toBe(RUN_DURATION_MS - RUN_TIME_CAP_BUFFER_MS);
    expect(game.status).toBe("playing");

    expect(skipRunTime(game)).toBe(true);
    expect(game.status).toBe("playing");
    expect(game.timeMs).toBe(RUN_DURATION_MS);
    expect(game.bigBossSpawned).toBe(true);
    expect(livingBigBoss(game)).not.toBeNull();

    const ended = createGame({ seed: 164, autoSpawn: false });
    ended.status = "victory";
    expect(skipRunTime(ended)).toBe(false);
    expect(jumpRunTimeToNearEnd(ended)).toBe(false);
  });

  it("place le chrono à 19:50 pour tester l'arrivée du Gros Boss en 10 secondes", () => {
    const game = createGame({ seed: 165, autoSpawn: false });
    expect(jumpRunTimeToNearEnd(game)).toBe(true);
    expect(game.timeMs).toBe(DEV_RUN_NEAR_END_MS);
    expect(game.status).toBe("playing");

    const steps = Math.ceil(10_000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps + 2; i += 1) {
      stepGame(game, idle(), FIXED_DT);
      if (game.bigBossSpawned) {
        break;
      }
    }

    expect(game.status).toBe("playing");
    expect(game.bigBossSpawned).toBe(true);
    expect(livingBigBoss(game)).not.toBeNull();
    expect(game.timeMs).toBeGreaterThanOrEqual(RUN_DURATION_MS);
  });

  it("affiche le timer HUD jusqu'à 20:00 sans dépasser la durée", () => {
    expect(formatRunTimerHud(0)).toBe("00:00 / 20:00");
    expect(formatRunTimerHud(MINI_BOSS_TIME_MS)).toBe("10:00 / 20:00");
    expect(formatRunTimerHud(RUN_DURATION_MS)).toBe("20:00 / 20:00");
    expect(formatRunTimerHud(RUN_DURATION_MS + 4000)).toBe("20:00 / 20:00");
    expect(runTimerProgress(0)).toBe(0);
    expect(runTimerProgress(MINI_BOSS_TIME_MS)).toBe(0.5);
    expect(runTimerProgress(RUN_DURATION_MS + 1)).toBe(1);
  });
});
