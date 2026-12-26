import { describe, expect, it } from "vitest";
import {
  BIG_BOSS_ENEMY_ID,
  BIG_BOSS_MAX_HP,
  ENEMIES,
  MINI_BOSS_ENEMY_ID,
  MINI_BOSS_MAX_HP,
  RUN_DURATION_MS,
  enemyDamageMultiplier,
  enemyHpMultiplier,
  enemyMasteryXpMultiplier,
  enemyRunXpMultiplier,
  enemyScrapMultiplier,
  masteryXpDegressiveFactor,
  masteryXpForEnemy,
  scaledScrapAmount,
  temporalDamageMultiplier,
  temporalHpMultiplier,
  temporalScrapMultiplier,
  temporalXpMultiplier,
} from "../src/data";
import { createGame, spawnBigBoss, spawnEnemy, spawnMiniBoss, stepGame } from "../src/engine/simulation";
import { createDefaultSave } from "../src/save/schema";
import { applyVictoryTierUnlock, migrateSave } from "../src/save/storage";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function killSpawned(game: GameState, enemyId: string): void {
  const enemy = spawnEnemy(game, enemyId, 220, 0);
  enemy.hp = 0;
  stepGame(game, idle(), 1 / 60);
}

describe("paliers de difficulté et XP dégressive", () => {
  it("applique M(delta) = 3 / (3 + 2 * delta^2) pour delta 0, 1, 2 et 3", () => {
    expect(masteryXpDegressiveFactor(1, 1)).toBe(1);
    expect(masteryXpDegressiveFactor(2, 2)).toBe(1);
    expect(masteryXpDegressiveFactor(2, 1)).toBe(0.6);
    expect(masteryXpDegressiveFactor(3, 1)).toBeCloseTo(3 / 11);
    expect(masteryXpDegressiveFactor(4, 1)).toBeCloseTo(1 / 7);
    expect(masteryXpDegressiveFactor(1, 2)).toBe(1);
  });

  it("migre une ancienne save sans champs palier et débloque le Palier 2 à la victoire Palier 1", () => {
    const migrated = migrateSave({
      schemaVersion: 1,
      stats: { runs: 4, kills: 20, bestTimeMs: 12_000 },
      account: { highestTierCleared: 0 },
    });
    expect(migrated.account.highestUnlockedTier).toBe(1);
    expect(migrated.account.selectedTier).toBe(1);
    expect(migrated.stats.runs).toBe(4);

    const unlocked = applyVictoryTierUnlock(migrated, 1);
    expect(unlocked.justUnlockedTier2).toBe(true);
    expect(unlocked.save.account.highestUnlockedTier).toBe(2);
    expect(unlocked.save.account.highestTierCleared).toBe(1);
    expect(unlocked.save.account.selectedTier).toBe(1);

    const again = applyVictoryTierUnlock(unlocked.save, 1);
    expect(again.justUnlockedTier2).toBe(false);
    expect(again.save.account.highestUnlockedTier).toBe(2);

    const palier2Win = applyVictoryTierUnlock(createDefaultSave(), 2);
    expect(palier2Win.justUnlockedTier2).toBe(false);
    expect(palier2Win.save.account.highestUnlockedTier).toBe(1);
  });

  it("applique le scaling Palier 2 aux ennemis et boss, et réduit la maîtrise en Palier 1", () => {
    const hunter = ENEMIES.scrapDrone;
    expect(hunter).toBeDefined();
    if (!hunter) {
      return;
    }

    const palier2 = createGame({
      seed: 2501,
      autoSpawn: false,
      tier: 2,
      highestUnlockedTier: 2,
    });
    const scaledHunter = spawnEnemy(palier2, "scrapDrone", 240, 0);
    expect(scaledHunter.maxHp).toBeCloseTo(hunter.maxHp * 2.1);
    expect(scaledHunter.contactDamage).toBeCloseTo(hunter.contactDamage * 1.45);

    const mini = spawnMiniBoss(palier2, 280, 40);
    expect(mini).not.toBeNull();
    expect(mini?.maxHp).toBeCloseTo(MINI_BOSS_MAX_HP * 2.1);
    expect(mini?.contactDamage).toBeCloseTo((ENEMIES[MINI_BOSS_ENEMY_ID]?.contactDamage ?? 0) * 1.45);

    const big = spawnBigBoss(palier2, -280, 40);
    expect(big).not.toBeNull();
    expect(big?.maxHp).toBeCloseTo(BIG_BOSS_MAX_HP * 2.1);

    palier2.weapons = palier2.weapons.slice(0, 1);
    killSpawned(palier2, "scrapDrone");
    expect(palier2.masteryXpGained.pulse).toBe(Math.floor(masteryXpForEnemy("scrapDrone") * 1.75));

    const farm = createGame({
      seed: 2502,
      autoSpawn: false,
      tier: 1,
      highestUnlockedTier: 2,
    });
    farm.weapons = farm.weapons.slice(0, 1);
    killSpawned(farm, "scrapDrone");
    expect(farm.masteryXpGained.pulse).toBe(
      Math.floor(masteryXpForEnemy("scrapDrone") * 0.6),
    );
  });

  it("fait progresser PV, dégâts, XP et Scraps de 00:00 à 20:00 sans dépendre du niveau", () => {
    expect(temporalHpMultiplier(0)).toBe(1);
    expect(temporalDamageMultiplier(0)).toBe(1);
    expect(temporalXpMultiplier(0)).toBe(1);
    expect(temporalScrapMultiplier(0)).toBe(1);
    expect(temporalHpMultiplier(RUN_DURATION_MS)).toBe(4);
    expect(temporalDamageMultiplier(RUN_DURATION_MS)).toBeCloseTo(1.6);
    expect(temporalXpMultiplier(RUN_DURATION_MS)).toBeCloseTo(1.8);
    expect(temporalScrapMultiplier(RUN_DURATION_MS)).toBeCloseTo(1.5);
    expect(temporalHpMultiplier(RUN_DURATION_MS / 2)).toBeCloseTo(2.5);

    expect(enemyHpMultiplier(1, RUN_DURATION_MS, true)).toBe(1);
    expect(enemyDamageMultiplier(1, RUN_DURATION_MS, true)).toBe(1);
    expect(enemyRunXpMultiplier(RUN_DURATION_MS, true)).toBe(1);
    expect(enemyMasteryXpMultiplier(1, 1, RUN_DURATION_MS, true)).toBe(1);
    expect(enemyScrapMultiplier(1, RUN_DURATION_MS, true)).toBe(1);

    const hunter = ENEMIES.scrapDrone;
    expect(hunter).toBeDefined();
    if (!hunter) {
      return;
    }

    const early = createGame({ seed: 2503, autoSpawn: false });
    early.level = 1;
    const earlyHunter = spawnEnemy(early, "scrapDrone", 200, 0);
    expect(earlyHunter.maxHp).toBeCloseTo(hunter.maxHp);
    expect(earlyHunter.contactDamage).toBeCloseTo(hunter.contactDamage);
    expect(earlyHunter.xp).toBeCloseTo(hunter.xp);

    const lateLow = createGame({ seed: 2504, autoSpawn: false });
    lateLow.timeMs = RUN_DURATION_MS;
    lateLow.level = 1;
    const lateHunter = spawnEnemy(lateLow, "scrapDrone", 200, 0);
    expect(lateHunter.maxHp).toBeCloseTo(hunter.maxHp * 4);
    expect(lateHunter.contactDamage).toBeCloseTo(hunter.contactDamage * 1.6);
    expect(lateHunter.xp).toBeCloseTo(hunter.xp * 1.8);

    const lateHigh = createGame({ seed: 2505, autoSpawn: false });
    lateHigh.timeMs = RUN_DURATION_MS;
    lateHigh.level = 40;
    const lateHighHunter = spawnEnemy(lateHigh, "scrapDrone", 200, 0);
    expect(lateHighHunter.maxHp).toBeCloseTo(lateHunter.maxHp);
    expect(lateHighHunter.contactDamage).toBeCloseTo(lateHunter.contactDamage);
    expect(lateHighHunter.xp).toBeCloseTo(lateHunter.xp);

    lateLow.weapons = lateLow.weapons.slice(0, 1);
    lateHunter.hp = 0;
    stepGame(lateLow, idle(), 1 / 60);
    expect(lateLow.masteryXpGained.pulse).toBe(Math.floor(masteryXpForEnemy("scrapDrone") * 1.8));
    expect(lateLow.gems[0]?.value).toBeCloseTo(hunter.xp * 1.8);

    const bossGame = createGame({ seed: 2506, autoSpawn: false });
    bossGame.timeMs = RUN_DURATION_MS;
    bossGame.level = 40;
    const boss = spawnBigBoss(bossGame, 260, 0);
    expect(boss?.maxHp).toBe(BIG_BOSS_MAX_HP);
    expect(boss?.xp).toBe(ENEMIES[BIG_BOSS_ENEMY_ID]?.xp);

    expect(scaledScrapAmount(2, temporalScrapMultiplier(RUN_DURATION_MS))).toBe(3);
    expect(scaledScrapAmount(1, 0.2)).toBe(1);
  });
});
