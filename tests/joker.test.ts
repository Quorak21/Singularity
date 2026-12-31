import { describe, expect, it } from "vitest";
import {
  APOCALYPSE_KILL_SCRAP_MULT,
  APOCALYPSE_KILL_XP_MULT,
  APOCALYPSE_MAX_ENEMIES,
  DEMON_ENEMY_ID,
  DEMON_SPAWN_DIST,
  JOKER_BANNER_FADE_MS,
  JOKER_BANNER_HOLD_MS,
  JOKER_BANNER_MS,
  JOKER_OUTCOMES,
  JOKER_OUTCOME_IDS,
  MAX_ENEMIES,
  MEDOC_HUE_PERIOD_MS,
  PERK_IDS,
  PERK_JOKER_DROP_WEIGHT,
  PERK_LIFE_MS,
  PERK_SPEED_BONUS,
  formatForcedJokerLabel,
  getScrapChestCost,
  jokerOutcomeFromRoll,
  perkIdFromRoll,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import {
  isJokerOutcomeActive,
  livingDemon,
  startJokerOutcome,
} from "../src/engine/joker";
import { hasActivePerk, perkMoveSpeedFactor, spawnJokerNearPlayer, spawnPerkDrop } from "../src/engine/perks";
import { currentEnemyCap } from "../src/engine/spawn";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import type { JokerOutcomeId } from "../src/data/joker";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.player.pickupRadius = 0;
  game.obstacles = [];
}

function placeJoker(game: GameState, x: number, y: number): void {
  game.perks.push({
    id: 1200 + game.perks.length,
    perkId: "joker",
    x,
    y,
    radius: 32,
    lifeMs: PERK_LIFE_MS,
  });
}

function stepMs(game: GameState, ms: number, keepAlive = true): void {
  const steps = Math.ceil(ms / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    if (keepAlive) {
      game.player.hp = game.player.maxHp;
    }
    stepGame(game, idle(), FIXED_DT);
  }
}

function scrapTotal(game: GameState): number {
  return game.scrapDrops.reduce((sum, scrap) => sum + scrap.value, 0);
}

describe("Joker", () => {
  it("pondère le Joker à ~4 % des drops et répartit les 4 issues", () => {
    expect(PERK_IDS).toContain("joker");
    expect(PERK_JOKER_DROP_WEIGHT).toBeCloseTo(0.04);
    expect(perkIdFromRoll(0.95)).not.toBe("joker");
    expect(perkIdFromRoll(0.97)).toBe("joker");
    expect(perkIdFromRoll(0.99)).toBe("joker");

    let jokerHits = 0;
    const samples = 1000;
    for (let i = 0; i < samples; i += 1) {
      if (perkIdFromRoll(i / samples) === "joker") {
        jokerHits += 1;
      }
    }
    expect(jokerHits / samples).toBeGreaterThan(0.03);
    expect(jokerHits / samples).toBeLessThan(0.05);

    const weights = JOKER_OUTCOME_IDS.map((id) => JOKER_OUTCOMES[id].weight);
    expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1);
    expect(jokerOutcomeFromRoll(0)).toBe("effetsDoubles");
    expect(jokerOutcomeFromRoll(0.4)).toBe("apocalypse");
    expect(jokerOutcomeFromRoll(0.7)).toBe("demon");
    expect(jokerOutcomeFromRoll(0.9)).toBe("medoc");
    expect(JOKER_OUTCOMES.demon.durationMs).toBe(45_000);
    expect(MEDOC_HUE_PERIOD_MS).toBeGreaterThanOrEqual(6000);

    const counts: Record<JokerOutcomeId, number> = {
      effetsDoubles: 0,
      apocalypse: 0,
      demon: 0,
      medoc: 0,
    };
    for (let i = 0; i < samples; i += 1) {
      counts[jokerOutcomeFromRoll(i / samples)] += 1;
    }
    expect(counts.effetsDoubles / samples).toBeGreaterThan(0.3);
    expect(counts.apocalypse / samples).toBeGreaterThan(0.2);
    expect(counts.demon / samples).toBeGreaterThan(0.15);
    expect(counts.medoc / samples).toBeGreaterThan(0.15);
  });

  it("n'est pas aspiré par l'aimant à XP et se ramasse au contact", () => {
    const game = createGame({ seed: 3801, autoSpawn: false });
    isolate(game);
    game.player.pickupRadius = 25;
    placeJoker(game, 80, 0);
    const beforeX = game.perks[0]?.x ?? 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.perks).toHaveLength(1);
    expect(game.perks[0]?.x).toBe(beforeX);

    game.forcedJokerOutcome = "effetsDoubles";
    game.perks[0]!.x = 0;
    game.perks[0]!.y = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.perks).toHaveLength(0);
    expect(game.activeJoker?.id).toBe("effetsDoubles");
    expect(game.jokerBanner).toBe("Effets doublés");
    expect(JOKER_BANNER_HOLD_MS).toBe(5000);
    expect(JOKER_BANNER_MS).toBe(JOKER_BANNER_HOLD_MS + JOKER_BANNER_FADE_MS);
    stepMs(game, 4000);
    expect(game.jokerBanner).toBe("Effets doublés");
    expect(game.jokerBannerMs).toBeGreaterThan(JOKER_BANNER_FADE_MS);
    stepMs(game, JOKER_BANNER_MS);
    expect(game.jokerBanner).toBeNull();
  });

  it("démarre et termine Effets doublés, avec perk de base doublé", () => {
    const game = createGame({ seed: 3802, autoSpawn: false });
    isolate(game);
    game.activePerks.push({
      id: "surchargeMoteur",
      remainingMs: 1200,
      durationMs: 10_000,
      shieldHp: 0,
      shieldMaxHp: 0,
    });
    startJokerOutcome(game, "effetsDoubles");
    expect(isJokerOutcomeActive(game, "effetsDoubles")).toBe(true);
    expect(game.activePerks.find((perk) => perk.id === "surchargeMoteur")?.remainingMs ?? 0).toBeGreaterThan(9000);
    expect(game.activePerks.some((perk) => perk.id === "surchargeMoteur" || perk.id === "cadenceMax" || perk.id === "bouclier")).toBe(
      true,
    );
    if (hasActivePerk(game, "surchargeMoteur")) {
      expect(perkMoveSpeedFactor(game)).toBeCloseTo(1 + PERK_SPEED_BONUS * 2);
    }
    expect(game.jokerBannerDetail).toContain("doublés");

    stepMs(game, 20_200);
    expect(isJokerOutcomeActive(game, "effetsDoubles")).toBe(false);
    expect(game.activeJoker).toBeNull();
    if (hasActivePerk(game, "surchargeMoteur")) {
      expect(perkMoveSpeedFactor(game)).toBeCloseTo(1 + PERK_SPEED_BONUS);
    } else {
      expect(perkMoveSpeedFactor(game)).toBe(1);
    }
  });

  it("applique Apocalypse puis restaure le plafond et les multiplicateurs", () => {
    const baseline = createGame({ seed: 3803, autoSpawn: false });
    isolate(baseline);
    const baseEnemy = spawnEnemy(baseline, "scrapDrone", 220, 0);
    const baseXp = baseEnemy.xp;
    baseEnemy.hp = 0;
    stepGame(baseline, idle(), FIXED_DT);
    const baseGem = baseline.gems[0]?.value ?? 0;
    expect(baseGem).toBeCloseTo(baseXp);

    const game = createGame({ seed: 3804, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "apocalypse");
    expect(isJokerOutcomeActive(game, "apocalypse")).toBe(true);
    expect(currentEnemyCap(game)).toBe(APOCALYPSE_MAX_ENEMIES);
    expect(game.jokerBanner).toBe("APOCALYPSE");
    expect(game.miniBossSpawned).toBe(false);
    expect(game.bigBossSpawned).toBe(false);

    const enemy = spawnEnemy(game, "shooter", 220, 0);
    const expectedXp = enemy.xp * APOCALYPSE_KILL_XP_MULT;
    enemy.hp = 0;
    game.rng.next = () => 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.gems[0]?.value ?? 0).toBeCloseTo(expectedXp);
    expect(scrapTotal(game)).toBeGreaterThan(0);
    const boostedScrap = scrapTotal(game);

    const plain = createGame({ seed: 3804, autoSpawn: false });
    isolate(plain);
    const plainEnemy = spawnEnemy(plain, "shooter", 220, 0);
    plainEnemy.hp = 0;
    plain.rng.next = () => 0;
    stepGame(plain, idle(), FIXED_DT);
    expect(boostedScrap).toBe(scrapTotal(plain) * APOCALYPSE_KILL_SCRAP_MULT);

    stepMs(game, 20_200);
    expect(isJokerOutcomeActive(game, "apocalypse")).toBe(false);
    expect(currentEnemyCap(game)).toBe(MAX_ENEMIES);

    const after = spawnEnemy(game, "scrapDrone", 240, 40);
    const afterXp = after.xp;
    after.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    const afterGem = game.gems.find((gem) => Math.abs(gem.value - afterXp) < 0.001);
    expect(afterGem?.value ?? 0).toBeCloseTo(afterXp);
  });

  it("fait chasser Le Démon 45 s, invincible, puis récompense la survie", () => {
    const game = createGame({ seed: 3805, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    expect(demon).toBeDefined();
    expect(demon?.defId).toBe(DEMON_ENEMY_ID);
    expect(game.activeJoker?.remainingMs ?? 0).toBeGreaterThan(44_000);
    expect(game.activeJoker?.durationMs).toBe(45_000);
    const dist = Math.hypot((demon?.x ?? 0) - game.player.x, (demon?.y ?? 0) - game.player.y);
    expect(dist).toBeGreaterThan(DEMON_SPAWN_DIST - 80);

    const hp = demon?.hp ?? 0;
    if (demon) {
      demon.hp -= 5000;
    }
    game.projectiles.push({
      id: 44,
      x: demon?.x ?? 0,
      y: demon?.y ?? 0,
      vx: 0,
      vy: 0,
      damage: 80,
      radius: 8,
      lifeMs: 400,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    stepGame(game, idle(), FIXED_DT);
    expect(livingDemon(game)?.hp).toBe(livingDemon(game)?.maxHp);
    expect(livingDemon(game)?.hp ?? 0).toBeGreaterThan(hp - 1);
    expect(game.kills).toBe(0);

    const startX = livingDemon(game)?.x ?? 0;
    stepMs(game, 400);
    expect(Math.abs((livingDemon(game)?.x ?? 0) - game.player.x)).toBeLessThan(Math.abs(startX - game.player.x) + 1);

    const contactGame = createGame({ seed: 3806, autoSpawn: false });
    isolate(contactGame);
    startJokerOutcome(contactGame, "demon");
    const hunter = livingDemon(contactGame);
    if (hunter) {
      hunter.x = 0;
      hunter.y = 0;
    }
    const hpBefore = contactGame.player.hp;
    stepGame(contactGame, idle(), FIXED_DT);
    expect(contactGame.player.hp).toBeLessThan(hpBefore);

    const dashGame = createGame({ seed: 3807, autoSpawn: false });
    isolate(dashGame);
    startJokerOutcome(dashGame, "demon");
    const dashDemon = livingDemon(dashGame);
    if (dashDemon) {
      dashDemon.x = 0;
      dashDemon.y = 0;
    }
    dashGame.player.dashing = true;
    dashGame.player.dashMs = 200;
    const dashHp = dashGame.player.hp;
    stepGame(dashGame, idle(), FIXED_DT);
    expect(dashGame.player.hp).toBe(dashHp);

    const godGame = createGame({ seed: 3808, autoSpawn: false });
    isolate(godGame);
    startJokerOutcome(godGame, "demon");
    const godDemon = livingDemon(godGame);
    if (godDemon) {
      godDemon.x = 0;
      godDemon.y = 0;
    }
    godGame.invincible = true;
    const godHp = godGame.player.hp;
    stepGame(godGame, idle(), FIXED_DT);
    expect(godGame.player.hp).toBe(godHp);

    stepMs(game, 22_000);
    expect(livingDemon(game)).toBeDefined();
    expect(game.activeJoker?.remainingMs ?? 0).toBeGreaterThan(21_000);

    const objectsBefore = Object.keys(game.runObjects).length;
    stepMs(game, 23_400);
    expect(livingDemon(game)).toBeUndefined();
    expect(game.activeJoker).toBeNull();
    expect(scrapTotal(game)).toBeGreaterThanOrEqual(getScrapChestCost(0) * 4 - 2);
    expect(Object.keys(game.runObjects).length).toBeGreaterThan(objectsBefore);
  });

  it("laisse le Game Over normal si l'exo tombe pendant Le Démon", () => {
    const game = createGame({ seed: 3809, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    if (demon) {
      demon.x = 0;
      demon.y = 0;
      demon.contactDamage = 10_000;
    }
    game.player.hp = 5;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("gameover");
    expect(scrapTotal(game)).toBe(0);
  });

  it("inverse les contrôles pendant Médoc mystère, double l'XP, puis restaure", () => {
    const game = createGame({ seed: 3810, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "medoc");
    expect(isJokerOutcomeActive(game, "medoc")).toBe(true);
    expect(game.jokerBanner).toBe("Médoc mystère");
    const startX = game.player.x;
    const startY = game.player.y;
    for (let i = 0; i < 20; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, { x: 1, y: 0, dash: false }, FIXED_DT);
    }
    expect(game.player.x).toBeLessThan(startX);
    for (let i = 0; i < 20; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, { x: 0, y: 1, dash: false }, FIXED_DT);
    }
    expect(game.player.y).toBeLessThan(startY);

    game.gems.push({ id: 70, x: 0, y: 0, value: 4, radius: 6 });
    game.player.x = 0;
    game.player.y = 0;
    const xpBefore = game.xp;
    const levelBefore = game.level;
    stepGame(game, idle(), FIXED_DT);
    const gained = game.level > levelBefore ? game.xp + game.xpToNext : game.xp - xpBefore;
    expect(gained).toBeGreaterThanOrEqual(8);

    stepMs(game, 60_200);
    expect(isJokerOutcomeActive(game, "medoc")).toBe(false);
    const restoredX = game.player.x;
    for (let i = 0; i < 20; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, { x: 1, y: 0, dash: false }, FIXED_DT);
    }
    expect(game.player.x).toBeGreaterThan(restoredX);
  });

  it("n'empile pas deux issues : un second Joker prolonge l'issue active", () => {
    const game = createGame({ seed: 3811, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "demon");
    stepMs(game, 1500);
    const remaining = game.activeJoker?.remainingMs ?? 0;
    expect(remaining).toBeLessThan(45_000);
    game.forcedJokerOutcome = "apocalypse";
    placeJoker(game, 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.activeJoker?.id).toBe("demon");
    expect(game.activeJoker?.remainingMs ?? 0).toBeGreaterThan(44_000);
    expect(game.enemies.filter((enemy) => enemy.defId === DEMON_ENEMY_ID)).toHaveLength(1);
    expect(isJokerOutcomeActive(game, "apocalypse")).toBe(false);
    expect(game.jokerBannerDetail).toContain("prolongée");
  });

  it("gèle le Joker en pause et expose Spawn Joker plus le cycle d'issue", () => {
    const game = createGame({ seed: 3812, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "apocalypse");
    const remaining = game.activeJoker?.remainingMs ?? 0;
    expect(togglePause(game)).toBe(true);
    stepGame(game, idle(), FIXED_DT);
    expect(game.activeJoker?.remainingMs).toBe(remaining);
    expect(togglePause(game)).toBe(true);

    expect(formatForcedJokerLabel(null)).toBe("Joker : aléatoire");
    expect(formatForcedJokerLabel("demon")).toBe("Joker : Le Démon");
    const spawned = spawnJokerNearPlayer(game);
    expect(spawned?.perkId).toBe("joker");
    expect(spawnPerkDrop(game, "joker", 180, 80)).not.toBeNull();
  });
});
