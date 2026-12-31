import { describe, expect, it } from "vitest";
import {
  ARENA,
  BIG_BOSS_RADIUS,
  BOSS_CREDIT_STANDARD_CHANCE,
  CREDIT_DROP_AMOUNT,
  CREDIT_LOOT_CLEARANCE_PX,
  CREDIT_RADIUS,
  DEV_CREDIT_CHEAT_AMOUNT,
  ELITE_CREDIT_DROP_CHANCE,
  GEM_RADIUS,
  LOOT_SPREAD_MAX_PX,
  LOOT_SPREAD_MIN_PX,
  MINI_BOSS_RADIUS,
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
import { persistEndedRun } from "../src/persistRun";
import { createDefaultSave } from "../src/save/schema";
import { formatCreditsGain, formatCreditsHud } from "../src/ui/format";
import type { GameState } from "../src/engine/types";
import type { StorageLike } from "../src/save/storage";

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

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

function expectCreditClearOfLoot(game: GameState): void {
  const credit = game.creditDrops[0] ?? null;
  expect(credit).not.toBeNull();
  if (!credit) {
    return;
  }
  expect(Math.abs(credit.x)).toBeLessThanOrEqual(ARENA.halfWidth - credit.radius + 0.01);
  expect(Math.abs(credit.y)).toBeLessThanOrEqual(ARENA.halfHeight - credit.radius + 0.01);
  for (const gem of game.gems) {
    expect(Math.hypot(credit.x - gem.x, credit.y - gem.y)).toBeGreaterThanOrEqual(
      credit.radius + gem.radius + CREDIT_LOOT_CLEARANCE_PX,
    );
  }
  for (const scrap of game.scrapDrops) {
    expect(Math.hypot(credit.x - scrap.x, credit.y - scrap.y)).toBeGreaterThanOrEqual(
      credit.radius + scrap.radius + CREDIT_LOOT_CLEARANCE_PX,
    );
  }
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
      CREDIT_RADIUS + SCRAP_RADIUS + CREDIT_LOOT_CLEARANCE_PX,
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
    expectCreditClearOfLoot(firstMini);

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
    expectCreditClearOfLoot(secondMiniDrop);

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
    expectCreditClearOfLoot(palier2);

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
    expect(firstBig.status).toBe("victory");
    expect(firstBig.credits).toBe(1);
    expect(firstBig.creditDrops).toHaveLength(0);
    expect(firstBig.runBossFirstKillClaimed.bigBoss).toBe(true);
  });

  it("place le Crédit du Mini-boss et du Gros Boss hors des Scraps, y compris près du bord", () => {
    const mini = createGame({ seed: 4113, autoSpawn: false });
    isolate(mini);
    const miniBoss = spawnMiniBoss(mini, 240, 0);
    expect(miniBoss).not.toBeNull();
    if (!miniBoss) {
      return;
    }
    mockRolls(mini, [0.999, 0.999]);
    miniBoss.hp = 0;
    stepGame(mini, idle(), FIXED_DT);
    expect(mini.scrapDrops.length).toBeGreaterThan(0);
    expect(mini.creditDrops).toHaveLength(1);
    expectCreditClearOfLoot(mini);

    const big = createGame({ seed: 4114, autoSpawn: false });
    isolate(big);
    const bigBoss = spawnBigBoss(big, 280, 0);
    expect(bigBoss).not.toBeNull();
    if (!bigBoss) {
      return;
    }
    mockRolls(big, [0.999, 0.999]);
    bigBoss.hp = 0;
    big.bigBossSpawned = false;
    stepGame(big, idle(), FIXED_DT);
    expect(big.status).toBe("playing");
    expect(big.scrapDrops.length).toBeGreaterThan(0);
    expect(big.creditDrops).toHaveLength(1);
    expectCreditClearOfLoot(big);

    const miniEdge = createGame({ seed: 4115, autoSpawn: false });
    isolate(miniEdge);
    const edgeMini = spawnMiniBoss(miniEdge, ARENA.halfWidth - MINI_BOSS_RADIUS, 0);
    expect(edgeMini).not.toBeNull();
    if (!edgeMini) {
      return;
    }
    mockRolls(miniEdge, [0.999, 0.999]);
    edgeMini.hp = 0;
    stepGame(miniEdge, idle(), FIXED_DT);
    expect(miniEdge.creditDrops).toHaveLength(1);
    expectCreditClearOfLoot(miniEdge);

    const bigEdge = createGame({ seed: 4116, autoSpawn: false });
    isolate(bigEdge);
    const edgeBig = spawnBigBoss(bigEdge, ARENA.halfWidth - BIG_BOSS_RADIUS, 0);
    expect(edgeBig).not.toBeNull();
    if (!edgeBig) {
      return;
    }
    mockRolls(bigEdge, [0.999, 0.999]);
    edgeBig.hp = 0;
    bigEdge.bigBossSpawned = false;
    stepGame(bigEdge, idle(), FIXED_DT);
    expect(bigEdge.creditDrops).toHaveLength(1);
    expectCreditClearOfLoot(bigEdge);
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

    const storage = memoryStorage();
    const first = persistEndedRun(createDefaultSave(), death, false, storage);
    const second = persistEndedRun(first.save, death, first.recordedRunEnd, storage);
    expect(first.save.account.credits).toBe(3);
    expect(second.save.account.credits).toBe(3);
    expect(second.save.stats.runs).toBe(1);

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
    expect(victory.credits).toBe(2);
    expect(victory.creditDrops).toHaveLength(0);
    const victoryStorage = memoryStorage();
    const persisted = persistEndedRun(createDefaultSave(), victory, false, victoryStorage);
    const persistedAgain = persistEndedRun(
      persisted.save,
      victory,
      persisted.recordedRunEnd,
      victoryStorage,
    );
    expect(persisted.save.account.credits).toBe(2);
    expect(persistedAgain.save.account.credits).toBe(2);
    expect(persisted.save.account.bossFirstKillCredits.bigBossTiers).toEqual([1]);
    expect(persistedAgain.save.stats.runs).toBe(1);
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
