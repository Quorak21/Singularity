import { describe, expect, it } from "vitest";
import {
  MAX_GEMS,
  MAX_GROUND_PERKS,
  MAX_SCRAP_DROPS,
  PERK_BIG_BOSS_DROP_CHANCE,
  PERK_CADENCE_BONUS,
  PERK_DROP_CHANCE,
  PERK_DROP_COOLDOWN_MS,
  PERK_ELITE_DROP_CHANCE,
  PERK_FADE_MS,
  PERK_LIFE_MS,
  PERK_MINI_BOSS_DROP_CHANCE,
  PERK_RADIUS,
  PERK_SHIELD_HP_RATIO,
  PERK_SPEED_BONUS,
  PERKS,
  PERK_IDS,
  perkDropChance,
  perkShieldHp,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import {
  applyPlayerDamage,
  hasActivePerk,
  perkFireRateFactor,
  perkMoveSpeedFactor,
  spawnPerkDrop,
  spawnPerkNearPlayer,
} from "../src/engine/perks";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.player.pickupRadius = 0;
}

function forcePerkRolls(game: GameState, chanceRoll: number, typeRoll = 0): void {
  const rolls = [0.999, 0.999, chanceRoll, typeRoll];
  game.rng.next = () => rolls.shift() ?? 0.999;
}

function killAt(
  game: GameState,
  enemyId: string,
  x: number,
  y: number,
  elite = false,
  chanceRoll?: number,
): void {
  const enemy = spawnEnemy(game, enemyId, x, y);
  enemy.isElite = elite;
  enemy.hp = 0;
  if (chanceRoll !== undefined) {
    forcePerkRolls(game, chanceRoll);
  }
  stepGame(game, idle(), FIXED_DT);
}

function placePerk(game: GameState, perkId: "surchargeMoteur" | "cadenceMax" | "bouclier", x: number, y: number): void {
  game.perks.push({
    id: 800 + game.perks.length,
    perkId,
    x,
    y,
    radius: PERK_RADIUS,
    lifeMs: PERK_LIFE_MS,
  });
}

describe("Perks au sol", () => {
  it("configure des taux rares, plus élevés pour Élites et boss, avec un plafond de 3", () => {
    expect(PERK_DROP_CHANCE).toBeLessThan(0.03);
    expect(PERK_ELITE_DROP_CHANCE).toBeGreaterThan(PERK_DROP_CHANCE);
    expect(PERK_MINI_BOSS_DROP_CHANCE).toBeGreaterThan(PERK_ELITE_DROP_CHANCE);
    expect(PERK_BIG_BOSS_DROP_CHANCE).toBeGreaterThan(PERK_MINI_BOSS_DROP_CHANCE);
    expect(perkDropChance(false, false, false)).toBe(PERK_DROP_CHANCE);
    expect(perkDropChance(true, false, false)).toBe(PERK_ELITE_DROP_CHANCE);
    expect(perkDropChance(false, true, false)).toBe(PERK_MINI_BOSS_DROP_CHANCE);
    expect(perkDropChance(false, false, true)).toBe(PERK_BIG_BOSS_DROP_CHANCE);
    expect(MAX_GROUND_PERKS).toBe(3);
    expect(PERK_LIFE_MS).toBe(30_000);
    expect(PERK_FADE_MS).toBe(5000);
    expect(PERKS.surchargeMoteur.durationMs).toBe(10_000);
    expect(PERKS.cadenceMax.durationMs).toBe(10_000);
    expect(PERKS.bouclier.durationMs).toBe(12_000);
    expect(PERKS.jackpot.durationMs).toBe(0);
    expect(PERK_IDS).toHaveLength(5);
    expect(PERK_IDS).toContain("joker");
    expect(PERK_SPEED_BONUS).toBe(0.4);
    expect(PERK_CADENCE_BONUS).toBe(0.5);
    expect(PERK_SHIELD_HP_RATIO).toBe(0.3);
  });

  it("droppe rarement, respecte le cooldown et le plafond au sol", () => {
    const missed = createGame({ seed: 3601, autoSpawn: false });
    isolate(missed);
    killAt(missed, "scrapDrone", 220, 0, false, 0.999);
    expect(missed.perks).toHaveLength(0);

    const dropped = createGame({ seed: 3602, autoSpawn: false });
    isolate(dropped);
    killAt(dropped, "scrapDrone", 220, 0, false, 0);
    expect(dropped.perks).toHaveLength(1);
    expect(dropped.perkDropCooldownMs).toBeGreaterThan(0);
    expect(dropped.perks[0]?.lifeMs).toBeGreaterThan(PERK_LIFE_MS - 50);

    killAt(dropped, "scrapDrone", 240, 0, false, 0);
    expect(dropped.perks).toHaveLength(1);

    dropped.perkDropCooldownMs = 0;
    dropped.perks = [];
    for (let i = 0; i < MAX_GROUND_PERKS; i += 1) {
      expect(spawnPerkDrop(dropped, "cadenceMax", 180 + i * 50, 80)).not.toBeNull();
    }
    expect(dropped.perks).toHaveLength(MAX_GROUND_PERKS);
    expect(spawnPerkDrop(dropped, "bouclier", 120, 120)).toBeNull();
    killAt(dropped, "scrapDrone", 260, 40, false, 0);
    expect(dropped.perks).toHaveLength(MAX_GROUND_PERKS);
  });

  it("fait disparaître un perk après 30 s, sans despawn des gemmes ni des Scraps", () => {
    const game = createGame({ seed: 3603, autoSpawn: false });
    isolate(game);
    game.perks.push({
      id: 41,
      perkId: "surchargeMoteur",
      x: 260,
      y: 40,
      radius: PERK_RADIUS,
      lifeMs: PERK_LIFE_MS,
    });
    game.gems.push({ id: 42, x: 280, y: -40, value: 4, radius: 6 });
    game.scrapDrops.push({ id: 43, x: 300, y: 10, value: 2, radius: 7 });

    const steps = Math.ceil((PERK_LIFE_MS + 40) / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, idle(), FIXED_DT);
    }

    expect(game.perks).toHaveLength(0);
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(4);
    expect(game.scrapDrops).toHaveLength(1);
    expect(game.scrapDrops[0]?.value).toBe(2);
    expect(MAX_GEMS).toBeGreaterThan(0);
    expect(MAX_SCRAP_DROPS).toBeGreaterThan(0);
  });

  it("ramasse au contact, sans E, et rafraîchit la durée sans empiler l'effet", () => {
    const game = createGame({ seed: 3604, autoSpawn: false });
    isolate(game);
    placePerk(game, "surchargeMoteur", 0, 0);
    stepGame(game, { x: 0, y: 0, dash: false, interact: true }, FIXED_DT);
    expect(game.perks).toHaveLength(0);
    expect(hasActivePerk(game, "surchargeMoteur")).toBe(true);
    expect(perkMoveSpeedFactor(game)).toBeCloseTo(1.4);
    expect(game.toasts.some((toast) => toast.text === "Surcharge moteur")).toBe(true);

    const firstRemaining = game.activePerks[0]?.remainingMs ?? 0;
    const waitSteps = Math.ceil(2000 / (FIXED_DT * 1000));
    for (let i = 0; i < waitSteps; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.activePerks[0]?.remainingMs ?? 0).toBeLessThan(firstRemaining);

    placePerk(game, "surchargeMoteur", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.activePerks).toHaveLength(1);
    expect(game.activePerks[0]?.remainingMs ?? 0).toBeGreaterThan(9000);
    expect(perkMoveSpeedFactor(game)).toBeCloseTo(1.4);
  });

  it("applique puis expire Surcharge moteur, Cadence max et Bouclier", () => {
    const speedGame = createGame({ seed: 3605, autoSpawn: false });
    isolate(speedGame);
    speedGame.obstacles = [];
    placePerk(speedGame, "surchargeMoteur", 0, 0);
    stepGame(speedGame, idle(), FIXED_DT);
    const startX = speedGame.player.x;
    const moveSteps = Math.ceil(500 / (FIXED_DT * 1000));
    for (let i = 0; i < moveSteps; i += 1) {
      stepGame(speedGame, { x: 1, y: 0, dash: false }, FIXED_DT);
    }
    const boosted = speedGame.player.x - startX;
    expect(boosted).toBeGreaterThan(speedGame.player.moveSpeed * 0.5 * 1.25);

    const expireSteps = Math.ceil(10_200 / (FIXED_DT * 1000));
    for (let i = 0; i < expireSteps; i += 1) {
      stepGame(speedGame, idle(), FIXED_DT);
    }
    expect(hasActivePerk(speedGame, "surchargeMoteur")).toBe(false);
    expect(perkMoveSpeedFactor(speedGame)).toBe(1);

    const cadenceGame = createGame({ seed: 3606, autoSpawn: false });
    cadenceGame.autoSpawn = false;
    cadenceGame.player.pickupRadius = 0;
    expect(perkFireRateFactor(cadenceGame)).toBe(1);
    placePerk(cadenceGame, "cadenceMax", 0, 0);
    stepGame(cadenceGame, idle(), FIXED_DT);
    expect(hasActivePerk(cadenceGame, "cadenceMax")).toBe(true);
    expect(perkFireRateFactor(cadenceGame)).toBeCloseTo(1.5);
    const cadenceEnemy = spawnEnemy(cadenceGame, "scrapDrone", 180, 0);
    cadenceEnemy.hp = 10_000;
    cadenceEnemy.maxHp = 10_000;
    let guard = 0;
    while (cadenceGame.projectiles.length === 0 && guard < 12) {
      stepGame(cadenceGame, idle(), FIXED_DT);
      guard += 1;
    }
    const pulse = cadenceGame.weapons.find((weapon) => weapon.id === "pulse");
    expect(pulse).toBeDefined();
    expect(pulse?.cooldownMs ?? 0).toBeGreaterThan(400);
    expect(pulse?.cooldownMs ?? 0).toBeLessThan(600);
    cadenceGame.weapons = [];
    cadenceGame.enemies = [];
    cadenceGame.gems = [];
    cadenceGame.perks = [];
    for (let i = 0; i < expireSteps; i += 1) {
      stepGame(cadenceGame, idle(), FIXED_DT);
    }
    expect(hasActivePerk(cadenceGame, "cadenceMax")).toBe(false);
    expect(perkFireRateFactor(cadenceGame)).toBe(1);

    const shieldGame = createGame({ seed: 3607, autoSpawn: false });
    isolate(shieldGame);
    placePerk(shieldGame, "bouclier", 0, 0);
    stepGame(shieldGame, idle(), FIXED_DT);
    expect(hasActivePerk(shieldGame, "bouclier")).toBe(true);
    expect(shieldGame.activePerks[0]?.shieldMaxHp).toBeCloseTo(perkShieldHp(shieldGame.player.maxHp));
    const shieldSteps = Math.ceil(12_200 / (FIXED_DT * 1000));
    for (let i = 0; i < shieldSteps; i += 1) {
      stepGame(shieldGame, idle(), FIXED_DT);
    }
    expect(hasActivePerk(shieldGame, "bouclier")).toBe(false);
  });

  it("fait absorber les hits par le Bouclier, sans consommer le bouclier en Dash ou F1", () => {
    const game = createGame({ seed: 3608, autoSpawn: false });
    isolate(game);
    placePerk(game, "bouclier", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    const hp = game.player.hp;
    const shieldHp = game.activePerks[0]?.shieldHp ?? 0;
    expect(shieldHp).toBeCloseTo(game.player.maxHp * 0.3);

    const resolved = applyPlayerDamage(game, 10);
    expect(resolved).toBe(10);
    expect(game.player.hp).toBe(hp);
    expect(game.activePerks[0]?.shieldHp ?? 0).toBeLessThan(shieldHp);

    applyPlayerDamage(game, 1000);
    expect(hasActivePerk(game, "bouclier")).toBe(false);
    expect(game.player.hp).toBeLessThan(hp);

    const dashGame = createGame({ seed: 3609, autoSpawn: false });
    isolate(dashGame);
    placePerk(dashGame, "bouclier", 0, 0);
    stepGame(dashGame, idle(), FIXED_DT);
    const dashShield = dashGame.activePerks[0]?.shieldHp ?? 0;
    dashGame.player.dashing = true;
    dashGame.player.dashMs = 200;
    spawnEnemy(dashGame, "scrapDrone", 0, 0);
    stepGame(dashGame, idle(), FIXED_DT);
    expect(dashGame.activePerks[0]?.shieldHp).toBe(dashShield);
    expect(dashGame.player.hp).toBe(dashGame.player.maxHp);

    const godGame = createGame({ seed: 3610, autoSpawn: false });
    isolate(godGame);
    placePerk(godGame, "bouclier", 0, 0);
    stepGame(godGame, idle(), FIXED_DT);
    const godShield = godGame.activePerks[0]?.shieldHp ?? 0;
    godGame.invincible = true;
    spawnEnemy(godGame, "scrapDrone", 0, 0);
    stepGame(godGame, idle(), FIXED_DT);
    expect(godGame.activePerks[0]?.shieldHp).toBe(godShield);
    expect(godGame.player.hp).toBe(godGame.player.maxHp);
  });

  it("gèle les perks en pause et permet Spawn Perk près du joueur", () => {
    const game = createGame({ seed: 3611, autoSpawn: false });
    isolate(game);
    game.perks.push({
      id: 51,
      perkId: "cadenceMax",
      x: 240,
      y: 0,
      radius: PERK_RADIUS,
      lifeMs: 12_000,
    });
    expect(togglePause(game)).toBe(true);
    stepGame(game, idle(), FIXED_DT);
    expect(game.perks[0]?.lifeMs).toBe(12_000);

    expect(togglePause(game)).toBe(true);
    const spawned = spawnPerkNearPlayer(game);
    expect(spawned).not.toBeNull();
    expect(game.perks.length).toBeGreaterThan(1);
    const first = spawnPerkNearPlayer(game);
    const second = spawnPerkNearPlayer(game);
    expect(first?.perkId).not.toBe(second?.perkId);
    expect(PERK_DROP_COOLDOWN_MS).toBeGreaterThan(0);
  });
});
