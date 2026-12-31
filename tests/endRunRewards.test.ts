import { describe, expect, it } from "vitest";
import { createGame, spawnBigBoss, stepGame } from "../src/engine/simulation";
import { FIXED_DT } from "../src/engine/loop";
import { startJackpotRoll } from "../src/engine/jackpot";
import { forceJackpotNearPlayer } from "../src/engine/perks";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.pickupRadius = 0;
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function scrapGround(game: GameState): number {
  return game.scrapDrops.reduce((sum, scrap) => sum + scrap.value, 0);
}

describe("récompenses de fin de run", () => {
  it("crédite le Jackpot en fin de run même si les rouleaux tournent encore", () => {
    const death = createGame({ seed: 4005, autoSpawn: false });
    isolate(death);
    death.forcedJackpotTier = "petit";
    startJackpotRoll(death);
    const amount = death.jackpotRoll?.amount ?? 0;
    expect(amount).toBeGreaterThan(0);
    expect(death.jackpotRoll?.remainingMs ?? 0).toBeGreaterThan(0);
    death.player.hp = 0;
    stepGame(death, idle(), FIXED_DT);
    expect(death.status).toBe("gameover");
    expect(death.scraps).toBe(amount);
    expect(scrapGround(death)).toBe(0);
    expect(death.jackpotRoll?.payoutDone).toBe(true);

    const victory = createGame({ seed: 4006, autoSpawn: false });
    isolate(victory);
    victory.forcedJackpotTier = "petit";
    startJackpotRoll(victory);
    const victoryAmount = victory.jackpotRoll?.amount ?? 0;
    expect(victoryAmount).toBeGreaterThan(0);
    const boss = spawnBigBoss(victory, 400, 0);
    if (boss) {
      boss.hp = 0;
    }
    stepGame(victory, idle(), FIXED_DT);
    expect(victory.status).toBe("victory");
    expect(victory.scraps).toBeGreaterThanOrEqual(victoryAmount);
    expect(victory.jackpotRoll?.payoutDone).toBe(true);
  });

  it("oublie un palier Jackpot forcé si le cadeau expire", () => {
    const jackpot = createGame({ seed: 4007, autoSpawn: false });
    isolate(jackpot);
    expect(forceJackpotNearPlayer(jackpot)?.perkId).toBe("jackpot");
    expect(jackpot.forcedJackpotTier).toBe("jackpot");
    jackpot.perks = [];
    stepGame(jackpot, idle(), FIXED_DT);
    expect(jackpot.forcedJackpotTier).toBeNull();
    expect(jackpot.perks).toHaveLength(0);
  });
});
