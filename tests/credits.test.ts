import { describe, expect, it } from "vitest";
import {
  BOSS_CREDIT_STANDARD_CHANCE,
  CREDIT_DROP_AMOUNT,
  CREDIT_RADIUS,
  DEV_CREDIT_CHEAT_AMOUNT,
  ELITE_CREDIT_DROP_CHANCE,
  GEM_RADIUS,
  LOOT_SPREAD_MAX_PX,
  LOOT_SPREAD_MIN_PX,
  SCRAP_DRONE_ENEMY_ID,
  SCRAP_RADIUS,
} from "../src/data";
import { addDevCredits, collectGroundCredits } from "../src/engine/credits";
import { FIXED_DT } from "../src/engine/loop";
import {
  createGame,
  spawnBigBoss,
  spawnElite,
  spawnEnemy,
  spawnMiniBoss,
  stepGame,
} from "../src/engine/simulation";
import { createDefaultSave } from "../src/save/schema";
import { applyRunCredits } from "../src/save/storage";
import { formatCreditsGain, formatCreditsHud } from "../src/ui/format";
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

function mockRolls(game: GameState, rolls: Array<number>): void {
  game.rng.next = () => rolls.shift() ?? 0.999;
}

function persistOnce(
  save: ReturnType<typeof createDefaultSave>,
  state: GameState,
  recorded: { current: boolean },
): ReturnType<typeof createDefaultSave> {
  if (recorded.current) {
    return save;
  }
  recorded.current = true;
  return applyRunCredits(save, {
    credits: state.credits,
    tier: state.tier,
    miniBossFirstKill: state.runBossFirstKillClaimed.miniBoss,
    bigBossFirstKill: state.runBossFirstKillClaimed.bigBoss,
  });
}

describe("Crédits persistants", () => {
  it("définit les taux de drop et le format HUD", () => {
    expect(ELITE_CREDIT_DROP_CHANCE).toBe(0.3);
    expect(BOSS_CREDIT_STANDARD_CHANCE).toBe(0.3);
    expect(CREDIT_DROP_AMOUNT).toBe(1);
    expect(DEV_CREDIT_CHEAT_AMOUNT).toBe(10);
    expect(formatCreditsHud(3.8)).toBe("Crédits 3");
    expect(formatCreditsGain(2)).toBe("+2 Crédits");
  });

  it("ne droppe pas de Crédit sur un ennemi normal", () => {
    const game = createGame({ seed: 4101, autoSpawn: false });
    isolate(game);
    const enemy = spawnEnemy(game, SCRAP_DRONE_ENEMY_ID, 220, 0);
    mockRolls(game, [0, 0, 0]);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.creditDrops).toHaveLength(0);
    expect(game.credits).toBe(0);
  });

  it("droppe 1 Crédit d'Élite selon le taux data, décalé de la gemme et du Scrap", () => {
    const dropped = createGame({ seed: 4102, autoSpawn: false });
    isolate(dropped);
    const elite = spawnElite(dropped, SCRAP_DRONE_ENEMY_ID, 220, 0);
    expect(elite).not.toBeNull();
    if (!elite) {
      return;
    }
    mockRolls(dropped, [0.999, ELITE_CREDIT_DROP_CHANCE - 0.001]);
    elite.hp = 0;
    stepGame(dropped, idle(), FIXED_DT);
    expect(dropped.creditDrops).toHaveLength(1);
    expect(dropped.creditDrops[0]?.value).toBe(1);
    const gem = dropped.gems[0];
    const scrap = dropped.scrapDrops[0];
    const credit = dropped.creditDrops[0];
    expect(gem).toBeDefined();
    expect(scrap).toBeDefined();
    expect(credit).toBeDefined();
    if (!gem || !scrap || !credit) {
      return;
    }
    const creditDist = Math.hypot(credit.x - gem.x, credit.y - gem.y);
    expect(creditDist).toBeGreaterThanOrEqual(LOOT_SPREAD_MIN_PX);
    expect(creditDist).toBeLessThanOrEqual(LOOT_SPREAD_MAX_PX);
    expect(creditDist).toBeGreaterThanOrEqual(GEM_RADIUS + CREDIT_RADIUS);
    expect(Math.hypot(credit.x - scrap.x, credit.y - scrap.y)).toBeGreaterThanOrEqual(
      CREDIT_RADIUS + SCRAP_RADIUS,
    );

    const missed = createGame({ seed: 4103, autoSpawn: false });
    isolate(missed);
    const missedElite = spawnElite(missed, SCRAP_DRONE_ENEMY_ID, 220, 0);
    expect(missedElite).not.toBeNull();
    if (!missedElite) {
      return;
    }
    mockRolls(missed, [0.999, ELITE_CREDIT_DROP_CHANCE]);
    missedElite.hp = 0;
    stepGame(missed, idle(), FIXED_DT);
    expect(missed.creditDrops).toHaveLength(0);
  });

  it("garantit 1 Crédit au premier kill Mini-boss / Gros Boss d'un palier, puis le taux standard", () => {
    const firstMini = createGame({ seed: 4104, autoSpawn: false });
    isolate(firstMini);
    const mini = spawnMiniBoss(firstMini, 240, 0);
    expect(mini).not.toBeNull();
    if (!mini) {
      return;
    }
    mockRolls(firstMini, [0.999, 0.999, 0.999]);
    mini.hp = 0;
    stepGame(firstMini, idle(), FIXED_DT);
    expect(firstMini.creditDrops).toHaveLength(1);
    expect(firstMini.runBossFirstKillClaimed.miniBoss).toBe(true);

    const secondMini = createGame({
      seed: 4105,
      autoSpawn: false,
      bossFirstKillCredits: { miniBossTiers: [1], bigBossTiers: [] },
    });
    isolate(secondMini);
    const miniAgain = spawnMiniBoss(secondMini, 240, 0);
    expect(miniAgain).not.toBeNull();
    if (!miniAgain) {
      return;
    }
    mockRolls(secondMini, [0.999, BOSS_CREDIT_STANDARD_CHANCE]);
    miniAgain.hp = 0;
    stepGame(secondMini, idle(), FIXED_DT);
    expect(secondMini.creditDrops).toHaveLength(0);
    expect(secondMini.runBossFirstKillClaimed.miniBoss).toBe(false);

    const secondMiniDrop = createGame({
      seed: 4106,
      autoSpawn: false,
      bossFirstKillCredits: { miniBossTiers: [1], bigBossTiers: [] },
    });
    isolate(secondMiniDrop);
    const miniDrop = spawnMiniBoss(secondMiniDrop, 240, 0);
    expect(miniDrop).not.toBeNull();
    if (!miniDrop) {
      return;
    }
    mockRolls(secondMiniDrop, [0.999, BOSS_CREDIT_STANDARD_CHANCE - 0.001]);
    miniDrop.hp = 0;
    stepGame(secondMiniDrop, idle(), FIXED_DT);
    expect(secondMiniDrop.creditDrops).toHaveLength(1);

    const palier2 = createGame({
      seed: 4107,
      autoSpawn: false,
      tier: 2,
      highestUnlockedTier: 2,
      bossFirstKillCredits: { miniBossTiers: [1], bigBossTiers: [1] },
    });
    isolate(palier2);
    const miniPalier2 = spawnMiniBoss(palier2, 240, 0);
    expect(miniPalier2).not.toBeNull();
    if (!miniPalier2) {
      return;
    }
    mockRolls(palier2, [0.999, 0.999]);
    miniPalier2.hp = 0;
    stepGame(palier2, idle(), FIXED_DT);
    expect(palier2.creditDrops).toHaveLength(1);
    expect(palier2.runBossFirstKillClaimed.miniBoss).toBe(true);

    const firstBig = createGame({ seed: 4108, autoSpawn: false });
    isolate(firstBig);
    const big = spawnBigBoss(firstBig, 260, 0);
    expect(big).not.toBeNull();
    if (!big) {
      return;
    }
    mockRolls(firstBig, [0.999, 0.999]);
    big.hp = 0;
    stepGame(firstBig, idle(), FIXED_DT);
    expect(firstBig.creditDrops.length + firstBig.credits).toBeGreaterThanOrEqual(1);
    expect(firstBig.runBossFirstKillClaimed.bigBoss).toBe(true);
  });

  it("attire et ramasse un Crédit comme les autres loots, sans despawn", () => {
    const game = createGame({ seed: 4109, autoSpawn: false });
    isolate(game);
    game.creditDrops.push({
      id: 90,
      x: 280,
      y: 0,
      value: 1,
      radius: CREDIT_RADIUS,
    });
    const steps = Math.ceil(35_000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.creditDrops).toHaveLength(1);

    game.player.pickupRadius = 40;
    game.creditDrops[0]!.x = 30;
    stepGame(game, idle(), FIXED_DT);
    expect(game.creditDrops.length === 0 || (game.creditDrops[0]?.x ?? 30) < 30).toBe(true);

    game.player.x = game.creditDrops[0]?.x ?? game.player.x;
    game.player.y = game.creditDrops[0]?.y ?? game.player.y;
    stepGame(game, idle(), FIXED_DT);
    expect(game.creditDrops).toHaveLength(0);
    expect(game.credits).toBe(1);
  });

  it("crédite les Crédits ramassés et ceux encore au sol à la mort et à la victoire, sans double compte", () => {
    const death = createGame({ seed: 4110, autoSpawn: false });
    isolate(death);
    death.credits = 2;
    death.creditDrops.push({
      id: 91,
      x: 300,
      y: 40,
      value: 1,
      radius: CREDIT_RADIUS,
    });
    death.player.hp = 0;
    stepGame(death, idle(), FIXED_DT);
    expect(death.status).toBe("gameover");
    expect(death.credits).toBe(3);
    expect(death.creditDrops).toHaveLength(0);
    collectGroundCredits(death);
    expect(death.credits).toBe(3);

    const recorded = { current: false };
    let save = persistOnce(createDefaultSave(), death, recorded);
    save = persistOnce(save, death, recorded);
    expect(save.account.credits).toBe(3);

    const victory = createGame({ seed: 4111, autoSpawn: false });
    isolate(victory);
    victory.credits = 1;
    const boss = spawnBigBoss(victory, 400, 0);
    expect(boss).not.toBeNull();
    if (boss) {
      mockRolls(victory, [0.999, 0.999]);
      boss.hp = 0;
    }
    stepGame(victory, idle(), FIXED_DT);
    expect(victory.status).toBe("victory");
    expect(victory.credits).toBeGreaterThanOrEqual(2);
    expect(victory.creditDrops).toHaveLength(0);
    const afterVictory = applyRunCredits(createDefaultSave(), {
      credits: victory.credits,
      tier: victory.tier,
      miniBossFirstKill: victory.runBossFirstKillClaimed.miniBoss,
      bigBossFirstKill: victory.runBossFirstKillClaimed.bigBoss,
    });
    expect(afterVictory.account.credits).toBe(victory.credits);
    expect(afterVictory.account.bossFirstKillCredits.bigBossTiers).toEqual([1]);
  });

  it("ajoute +10 Crédits via l'outil dev pendant la run", () => {
    const game = createGame({ seed: 4112, autoSpawn: false });
    isolate(game);
    expect(addDevCredits(game)).toBe(true);
    expect(game.credits).toBe(10);
    game.status = "gameover";
    expect(addDevCredits(game)).toBe(false);
    expect(game.credits).toBe(10);
  });
});
