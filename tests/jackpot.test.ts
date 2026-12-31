import { describe, expect, it } from "vitest";
import {
  JACKPOT_RESULT_FADE_MS,
  JACKPOT_RESULT_HOLD_MS,
  JACKPOT_ROLL_MS,
  JACKPOT_TIERS,
  MAX_GROUND_PERKS,
  MAX_SCRAP_DROPS,
  PERK_IDS,
  PERK_JACKPOT_DROP_WEIGHT,
  PERK_LIFE_MS,
  getScrapChestCost,
  jackpotTierFromRoll,
  perkIdFromRoll,
  temporalScrapMultiplier,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { forceJackpotNearPlayer, spawnPerkDrop, spawnPerkNearPlayer } from "../src/engine/perks";
import { jackpotDisplayFade, jackpotResultVisible, jackpotScrapAmount } from "../src/engine/jackpot";
import { createGame, stepGame, togglePause } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import type { PerkId } from "../src/data/perks";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.player.pickupRadius = 0;
}

function placePerk(game: GameState, perkId: PerkId, x: number, y: number): void {
  game.perks.push({
    id: 900 + game.perks.length,
    perkId,
    x,
    y,
    radius: perkId === "jackpot" ? 28 : 22,
    lifeMs: PERK_LIFE_MS,
  });
}

function stepMs(game: GameState, ms: number): void {
  const steps = Math.ceil(ms / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    game.player.hp = game.player.maxHp;
    stepGame(game, idle(), FIXED_DT);
  }
}

function scrapTotal(game: GameState): number {
  return game.scrapDrops.reduce((sum, scrap) => sum + scrap.value, 0);
}

describe("Perk Scraps jackpot", () => {
  it("pondère le Jackpot plus rare que les 3 autres perks, avec 3 paliers dont JACKPOT rare", () => {
    expect(PERK_IDS).toContain("jackpot");
    expect(PERK_JACKPOT_DROP_WEIGHT).toBeCloseTo(0.15);
    expect(perkIdFromRoll(0)).toBe("surchargeMoteur");
    expect(perkIdFromRoll(0.8)).not.toBe("jackpot");
    expect(perkIdFromRoll(0.82)).toBe("jackpot");
    expect(perkIdFromRoll(0.95)).toBe("jackpot");
    expect(perkIdFromRoll(0.97)).toBe("joker");

    let jackpotHits = 0;
    const samples = 1000;
    for (let i = 0; i < samples; i += 1) {
      if (perkIdFromRoll(i / samples) === "jackpot") {
        jackpotHits += 1;
      }
    }
    expect(jackpotHits / samples).toBeGreaterThan(0.12);
    expect(jackpotHits / samples).toBeLessThan(0.18);
    expect(perkIdFromRoll(0.99)).toBe("joker");

    expect(JACKPOT_TIERS.petit.weight).toBeGreaterThan(JACKPOT_TIERS.gros.weight);
    expect(JACKPOT_TIERS.gros.weight).toBeGreaterThan(JACKPOT_TIERS.jackpot.weight);
    expect(JACKPOT_TIERS.jackpot.weight).toBeCloseTo(0.05);
    expect(jackpotTierFromRoll(0)).toBe("petit");
    expect(jackpotTierFromRoll(0.7)).toBe("gros");
    expect(jackpotTierFromRoll(0.96)).toBe("jackpot");
  });

  it("scale les montants au prix du coffre et au temps de run", () => {
    const startChest = getScrapChestCost(0);
    const laterChest = getScrapChestCost(3);
    expect(laterChest).toBeGreaterThan(startChest);

    const petitStart = jackpotScrapAmount("petit", 0, 1);
    const grosStart = jackpotScrapAmount("gros", 0, 1);
    const jackpotStart = jackpotScrapAmount("jackpot", 0, 1);
    expect(petitStart).toBe(startChest);
    expect(grosStart).toBeGreaterThanOrEqual(startChest * 2);
    expect(grosStart).toBeLessThanOrEqual(startChest * 3);
    expect(jackpotStart).toBeGreaterThanOrEqual(startChest * 5);
    expect(jackpotStart).toBeLessThanOrEqual(startChest * 6);

    const petitLaterChest = jackpotScrapAmount("petit", 3, 1);
    expect(petitLaterChest).toBe(laterChest);

    const lateMul = temporalScrapMultiplier(20 * 60 * 1000);
    expect(lateMul).toBeGreaterThan(1);
    const petitLate = jackpotScrapAmount("petit", 0, lateMul);
    expect(petitLate).toBeGreaterThan(petitStart);
  });

  it("lance les rouleaux sans pause, puis pose les Scraps au sol sans despawn", () => {
    const game = createGame({ seed: 3701, autoSpawn: false });
    isolate(game);
    game.forcedJackpotTier = "jackpot";
    placePerk(game, "jackpot", 0, 0);
    const timeBefore = game.timeMs;
    stepGame(game, idle(), FIXED_DT);

    expect(game.status).toBe("playing");
    expect(game.perks).toHaveLength(0);
    expect(game.jackpotRoll).not.toBeNull();
    expect(game.jackpotRoll?.tier).toBe("jackpot");
    expect(game.activePerks).toHaveLength(0);
    expect(game.scrapDrops).toHaveLength(0);
    expect(game.timeMs).toBeGreaterThan(timeBefore);

    const expected = jackpotScrapAmount("jackpot", 0, 1);
    expect(game.jackpotRoll?.amount).toBe(expected);

    stepMs(game, JACKPOT_ROLL_MS + 40);
    expect(game.status).toBe("playing");
    expect(game.jackpotRoll).not.toBeNull();
    expect(game.jackpotRoll?.payoutDone).toBe(true);
    expect(game.jackpotRoll ? jackpotResultVisible(game.jackpotRoll) : false).toBe(true);
    expect(game.jackpotRoll ? jackpotDisplayFade(game.jackpotRoll) : 0).toBe(1);
    expect(game.scrapDrops.length).toBeGreaterThan(1);
    expect(scrapTotal(game)).toBe(expected);
    expect(game.toasts.some((toast) => toast.text === `+${expected} Scraps`)).toBe(true);
    expect(game.jackpotBanner).toBe("JACKPOT !");
    expect(game.jackpotCoins.length).toBeGreaterThan(0);

    stepMs(game, JACKPOT_RESULT_HOLD_MS - 80);
    expect(game.status).toBe("playing");
    expect(game.jackpotRoll).not.toBeNull();
    expect(game.jackpotRoll ? jackpotDisplayFade(game.jackpotRoll) : 0).toBe(1);
    expect(game.jackpotBanner).toBe("JACKPOT !");

    stepMs(game, JACKPOT_RESULT_FADE_MS + 80);
    expect(game.jackpotRoll).toBeNull();
    expect(game.jackpotBanner).toBeNull();

    const remaining = scrapTotal(game);
    stepMs(game, PERK_LIFE_MS + 80);
    expect(scrapTotal(game)).toBe(remaining);
    expect(game.scrapDrops.length).toBeGreaterThan(0);
    expect(MAX_SCRAP_DROPS).toBeGreaterThan(0);
  });

  it("respecte le plafond de 3 perks au sol et la durée de 30 s pour le Jackpot", () => {
    const game = createGame({ seed: 3702, autoSpawn: false });
    isolate(game);
    for (let i = 0; i < MAX_GROUND_PERKS; i += 1) {
      expect(spawnPerkDrop(game, i === 2 ? "jackpot" : "cadenceMax", 180 + i * 50, 80)).not.toBeNull();
    }
    expect(game.perks).toHaveLength(MAX_GROUND_PERKS);
    expect(game.perks.some((drop) => drop.perkId === "jackpot")).toBe(true);
    expect(spawnPerkDrop(game, "jackpot", 120, 120)).toBeNull();

    game.perks = [];
    game.perks.push({
      id: 77,
      perkId: "jackpot",
      x: 260,
      y: 40,
      radius: 28,
      lifeMs: PERK_LIFE_MS,
    });
    game.scrapDrops.push({ id: 78, x: 300, y: 10, value: 2, radius: 7 });
    stepMs(game, PERK_LIFE_MS + 40);
    expect(game.perks).toHaveLength(0);
    expect(game.scrapDrops).toHaveLength(1);
    expect(game.scrapDrops[0]?.value).toBe(2);
  });

  it("gèle le tirage en pause, cycle le Jackpot via Spawn Perk et force le palier JACKPOT", () => {
    const game = createGame({ seed: 3703, autoSpawn: false });
    isolate(game);
    placePerk(game, "jackpot", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.jackpotRoll).not.toBeNull();
    const remaining = game.jackpotRoll?.remainingMs ?? 0;
    expect(togglePause(game)).toBe(true);
    stepGame(game, idle(), FIXED_DT);
    expect(game.jackpotRoll?.remainingMs).toBe(remaining);

    expect(togglePause(game)).toBe(true);
    const spawned: Array<PerkId> = [];
    for (let i = 0; i < PERK_IDS.length; i += 1) {
      const drop = spawnPerkNearPlayer(game);
      expect(drop).not.toBeNull();
      if (drop) {
        spawned.push(drop.perkId);
      }
    }
    expect(spawned).toContain("jackpot");

    const forced = forceJackpotNearPlayer(game);
    expect(forced?.perkId).toBe("jackpot");
    expect(game.forcedJackpotTier).toBe("jackpot");
  });

  it("scale le gain Jackpot avec le temps de run au ramassage", () => {
    const early = createGame({ seed: 3704, autoSpawn: false });
    isolate(early);
    early.forcedJackpotTier = "petit";
    placePerk(early, "jackpot", 0, 0);
    stepGame(early, idle(), FIXED_DT);
    const earlyAmount = early.jackpotRoll?.amount ?? 0;

    const late = createGame({ seed: 3705, autoSpawn: false });
    isolate(late);
    late.timeMs = 20 * 60 * 1000;
    late.forcedJackpotTier = "petit";
    placePerk(late, "jackpot", 0, 0);
    stepGame(late, idle(), FIXED_DT);
    expect(late.jackpotRoll?.amount ?? 0).toBeGreaterThan(earlyAmount);
  });
});
