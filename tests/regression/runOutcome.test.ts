import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../../src/engine/loop";
import { createGame, spawnBigBoss, spawnEnemy, stepGame } from "../../src/engine/simulation";
import type { GameState } from "../../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

describe("fin de run", () => {
  it("fait apparaître le Noyau Oméga après 72 000 ticks depuis 0:00, sans victoire automatique", () => {
    const game = createGame({ seed: 2009, autoSpawn: false });
    game.weapons = [];
    game.player.hp = 10_000;
    game.player.maxHp = 10_000;
    for (let i = 0; i < 72_000; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.status).toBe("playing");
    expect(game.timeMs).toBeGreaterThanOrEqual(1_200_000);
    expect(game.bigBossSpawned).toBe(true);
  }, 20_000);

  it("gèle les FX au Game Over comme en victoire", () => {
    const game = createGame({ seed: 2011, autoSpawn: false });
    game.weapons = [];
    game.status = "gameover";
    game.fx.push({
      id: 3,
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
    stepGame(game, idle(), FIXED_DT);
    expect(game.fx[0]?.lifeMs).toBe(200);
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
});
