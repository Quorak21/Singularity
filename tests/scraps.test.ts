import { describe, expect, it } from "vitest";
import {
  ARENA,
  CHASSIS,
  DEFAULT_CHASSIS_ID,
  ENEMIES,
  GEM_MAGNET_FACTOR,
  GEM_RADIUS,
  JAMMER_ENEMY_ID,
  LOOT_SPREAD_MAX_PX,
  LOOT_SPREAD_MIN_PX,
  NANOREPAIR_RADIUS,
  RELAY_ENEMY_ID,
  SCRAP_DROPS,
  MAX_SCRAP_DROPS,
  SCRAP_RADIUS,
  SHOOTER_ENEMY_ID,
  SNIPER_ENEMY_ID,
  scrapDropForEnemy,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";
import {
  SAVE_SCHEMA_VERSION,
  createDefaultSave,
} from "../src/save/schema";
import { applyRunResult } from "../src/save/storage";
import { formatScrapsHud } from "../src/ui/format";

function idle() {
  return { x: 0, y: 0 };
}

function insideArena(x: number, y: number, radius: number): boolean {
  return (
    x >= -ARENA.halfWidth + radius &&
    x <= ARENA.halfWidth - radius &&
    y >= -ARENA.halfHeight + radius &&
    y <= ARENA.halfHeight - radius
  );
}

function mockLootRolls(
  game: ReturnType<typeof createGame>,
  nanorepairRoll: number,
  scrapRoll: number,
): void {
  const rolls = [nanorepairRoll, scrapRoll];
  game.rng.next = () => rolls.shift() ?? 0.999;
}

function killEnemyOf(
  game: ReturnType<typeof createGame>,
  enemyId: string,
  scrapRoll: number,
): void {
  const enemy = spawnEnemy(game, enemyId, 220, 0);
  mockLootRolls(game, 0.999, scrapRoll);
  enemy.hp = 0;
  stepGame(game, idle(), FIXED_DT);
}

describe("Scraps au sol", () => {
  it("configure chance et montant par archétype", () => {
    expect(SCRAP_DROPS.scrapDrone).toEqual({ chance: 0.35, amount: 2 });
    expect(SCRAP_DROPS.shooter).toEqual({ chance: 0.5, amount: 4 });
    expect(SCRAP_DROPS.sniper).toEqual({ chance: 0.75, amount: 8 });
    expect(SCRAP_DROPS.relay).toEqual({ chance: 0.75, amount: 8 });
    expect(SCRAP_DROPS.jammer).toEqual({ chance: 0.75, amount: 8 });
    expect(scrapDropForEnemy("scrapDrone")?.amount).toBe(2);
    expect(MAX_SCRAP_DROPS).toBe(200);
    expect(formatScrapsHud(12.8)).toBe("Scraps 12");
    expect(formatScrapsHud(-3)).toBe("Scraps 0");
  });

  it("droppe les montants configurés selon la chance de chaque archétype", () => {
    const cases: Array<{ id: string; chance: number; amount: number }> = [
      { id: "scrapDrone", chance: 0.35, amount: 2 },
      { id: SHOOTER_ENEMY_ID, chance: 0.5, amount: 4 },
      { id: SNIPER_ENEMY_ID, chance: 0.75, amount: 8 },
      { id: RELAY_ENEMY_ID, chance: 0.75, amount: 8 },
      { id: JAMMER_ENEMY_ID, chance: 0.75, amount: 8 },
    ];

    for (const entry of cases) {
      const dropped = createGame({ seed: 180, autoSpawn: false });
      dropped.weapons = [];
      killEnemyOf(dropped, entry.id, entry.chance - 0.001);
      expect(dropped.kills).toBe(1);
      expect(dropped.scrapDrops).toHaveLength(1);
      expect(dropped.scrapDrops[0]?.value).toBe(entry.amount);
      expect(dropped.scrapDrops[0]?.radius).toBe(SCRAP_RADIUS);

      const missed = createGame({ seed: 181, autoSpawn: false });
      missed.weapons = [];
      killEnemyOf(missed, entry.id, entry.chance);
      expect(missed.kills).toBe(1);
      expect(missed.scrapDrops).toHaveLength(0);
    }
  });

  it("droppe toujours la gemme d'XP et décale le Scrap à côté, dans l'arène", () => {
    const game = createGame({ seed: 194, autoSpawn: false });
    game.weapons = [];
    const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
    mockLootRolls(game, 0, 0);
    const enemyXp = enemy.xp;
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);

    expect(game.kills).toBe(1);
    expect(game.gems).toHaveLength(1);
    expect(game.gems[0]?.value).toBe(enemyXp);
    expect(game.scrapDrops).toHaveLength(1);
    expect(game.nanorepairs).toHaveLength(1);

    const gem = game.gems[0];
    const scrap = game.scrapDrops[0];
    const pack = game.nanorepairs[0];
    expect(gem).toBeDefined();
    expect(scrap).toBeDefined();
    expect(pack).toBeDefined();
    if (!gem || !scrap || !pack) {
      return;
    }

    const scrapDist = Math.hypot(scrap.x - gem.x, scrap.y - gem.y);
    const packDist = Math.hypot(pack.x - gem.x, pack.y - gem.y);
    expect(scrap.x === gem.x && scrap.y === gem.y).toBe(false);
    expect(scrapDist).toBeGreaterThanOrEqual(LOOT_SPREAD_MIN_PX);
    expect(scrapDist).toBeLessThanOrEqual(LOOT_SPREAD_MAX_PX);
    expect(scrapDist).toBeGreaterThanOrEqual(GEM_RADIUS + SCRAP_RADIUS);
    expect(packDist).toBeGreaterThanOrEqual(GEM_RADIUS + NANOREPAIR_RADIUS);
    expect(Math.hypot(scrap.x - pack.x, scrap.y - pack.y)).toBeGreaterThanOrEqual(
      SCRAP_RADIUS + NANOREPAIR_RADIUS,
    );

    expect(insideArena(gem.x, gem.y, gem.radius)).toBe(true);
    expect(insideArena(scrap.x, scrap.y, scrap.radius)).toBe(true);
    expect(insideArena(pack.x, pack.y, pack.radius)).toBe(true);

    const edge = createGame({ seed: 195, autoSpawn: false });
    edge.weapons = [];
    const hunter = ENEMIES.scrapDrone;
    expect(hunter).toBeDefined();
    const edgeX = ARENA.halfWidth - (hunter?.radius ?? 12);
    const edgeEnemy = spawnEnemy(edge, "scrapDrone", edgeX, 0);
    mockLootRolls(edge, 0.999, 0);
    edgeEnemy.hp = 0;
    stepGame(edge, idle(), FIXED_DT);
    expect(edge.gems).toHaveLength(1);
    expect(edge.scrapDrops).toHaveLength(1);
    const edgeGem = edge.gems[0];
    const edgeScrap = edge.scrapDrops[0];
    expect(edgeGem).toBeDefined();
    expect(edgeScrap).toBeDefined();
    if (!edgeGem || !edgeScrap) {
      return;
    }
    expect(edgeScrap.x === edgeGem.x && edgeScrap.y === edgeGem.y).toBe(false);
    expect(Math.hypot(edgeScrap.x - edgeGem.x, edgeScrap.y - edgeGem.y)).toBeGreaterThanOrEqual(
      GEM_RADIUS + SCRAP_RADIUS,
    );
    expect(insideArena(edgeScrap.x, edgeScrap.y, edgeScrap.radius)).toBe(true);
  });

  it("attire un Scrap dans le rayon de ramassage effectif, bonus Drones inclus", () => {
    const chassis = CHASSIS[DEFAULT_CHASSIS_ID];
    expect(chassis).toBeDefined();
    const magnetRadius = (chassis?.pickupRadius ?? 0) * GEM_MAGNET_FACTOR;

    const outside = createGame({ seed: 182, autoSpawn: false });
    outside.weapons = [];
    outside.scrapDrops.push({
      id: 80,
      x: magnetRadius + 8,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    stepGame(outside, idle(), FIXED_DT);
    expect(outside.scrapDrops[0]?.x).toBe(magnetRadius + 8);

    const inside = createGame({ seed: 183, autoSpawn: false });
    inside.weapons = [];
    const insideStart = magnetRadius - 3;
    inside.scrapDrops.push({
      id: 81,
      x: insideStart,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    stepGame(inside, idle(), FIXED_DT);
    expect(
      inside.scrapDrops.length === 0 || (inside.scrapDrops[0]?.x ?? insideStart) < insideStart,
    ).toBe(true);

    const boosted = createGame({
      seed: 184,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 100, overclockXp: 0 },
      },
    });
    boosted.weapons = [];
    expect(boosted.player.pickupRadius).toBe((chassis?.pickupRadius ?? 0) + 20);
    const boostedMagnet = boosted.player.pickupRadius * GEM_MAGNET_FACTOR;
    const boostedStart = magnetRadius + 8;
    expect(boostedStart).toBeLessThan(boostedMagnet);
    boosted.scrapDrops.push({
      id: 82,
      x: boostedStart,
      y: 0,
      value: 4,
      radius: SCRAP_RADIUS,
    });
    stepGame(boosted, idle(), FIXED_DT);
    expect(
      boosted.scrapDrops.length === 0 || (boosted.scrapDrops[0]?.x ?? boostedStart) < boostedStart,
    ).toBe(true);
  });

  it("ramasse au chevauchement des corps (rayon Scrap + rayon joueur) et incrémente les Scraps", () => {
    const game = createGame({ seed: 185, autoSpawn: false });
    game.weapons = [];
    game.player.pickupRadius = 0;
    const overlapDistance = game.player.radius + SCRAP_RADIUS - 0.5;
    expect(overlapDistance).toBeGreaterThan(game.player.radius);

    game.scrapDrops.push({
      id: 83,
      x: overlapDistance,
      y: 0,
      value: 4,
      radius: SCRAP_RADIUS,
    });
    stepGame(game, idle(), FIXED_DT);
    expect(game.scrapDrops).toHaveLength(0);
    expect(game.scraps).toBe(4);

    const far = createGame({ seed: 186, autoSpawn: false });
    far.weapons = [];
    far.player.pickupRadius = 0;
    far.scrapDrops.push({
      id: 84,
      x: far.player.radius + SCRAP_RADIUS + 2,
      y: 0,
      value: 8,
      radius: SCRAP_RADIUS,
    });
    stepGame(far, idle(), FIXED_DT);
    expect(far.scrapDrops).toHaveLength(1);
    expect(far.scraps).toBe(0);
  });

  it("conserve un Scrap non ramassé après plus de 5 minutes au sol", () => {
    const game = createGame({ seed: 187, autoSpawn: false });
    game.weapons = [];
    game.player.pickupRadius = 0;
    game.scrapDrops.push({
      id: 85,
      x: 400,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
      lifeMs: 40,
    });
    const steps = Math.ceil(301_000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      game.player.hp = game.player.maxHp;
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.scrapDrops).toHaveLength(1);
    expect(game.scrapDrops[0]?.value).toBe(2);
    expect(game.scraps).toBe(0);
  });

  it("fusionne les Scraps au-delà du seuil sans perdre de valeur", () => {
    const game = createGame({ seed: 196, autoSpawn: false });
    game.weapons = [];
    game.player.pickupRadius = 0;
    let total = 0;
    for (let i = 0; i < MAX_SCRAP_DROPS + 13; i += 1) {
      const value = 2 + (i % 4);
      total += value;
      game.scrapDrops.push({
        id: 300 + i,
        x: 320 + (i % 16),
        y: 200 + Math.floor(i / 16),
        value,
        radius: SCRAP_RADIUS,
      });
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.scrapDrops.length).toBeLessThanOrEqual(MAX_SCRAP_DROPS);
    expect(game.scrapDrops.reduce((sum, scrap) => sum + scrap.value, 0)).toBe(total);
    expect(game.scrapDrops.some((scrap) => scrap.radius > SCRAP_RADIUS)).toBe(true);
    expect(game.scraps).toBe(0);
  });

  it("gèle l'aimant en pause, level-up, Game Over et Victoire", () => {
    const paused = createGame({ seed: 188, autoSpawn: false });
    paused.weapons = [];
    paused.scrapDrops.push({
      id: 86,
      x: 20,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    expect(togglePause(paused)).toBe(true);
    stepGame(paused, idle(), FIXED_DT);
    expect(paused.scrapDrops[0]?.x).toBe(20);
    expect(paused.scraps).toBe(0);

    const leveling = createGame({ seed: 189, autoSpawn: false });
    leveling.weapons = [];
    leveling.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(leveling, idle(), FIXED_DT);
    expect(leveling.status).toBe("levelup");
    leveling.scrapDrops.push({
      id: 87,
      x: 20,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    stepGame(leveling, idle(), FIXED_DT);
    expect(leveling.scrapDrops[0]?.x).toBe(20);
    expect(leveling.scraps).toBe(0);

    const over = createGame({ seed: 190, autoSpawn: false });
    over.weapons = [];
    over.status = "gameover";
    over.scrapDrops.push({
      id: 88,
      x: 20,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    stepGame(over, idle(), FIXED_DT);
    expect(over.scrapDrops[0]?.x).toBe(20);

    const victory = createGame({ seed: 191, autoSpawn: false });
    victory.weapons = [];
    victory.status = "victory";
    victory.scrapDrops.push({
      id: 89,
      x: 20,
      y: 0,
      value: 2,
      radius: SCRAP_RADIUS,
    });
    stepGame(victory, idle(), FIXED_DT);
    expect(victory.scrapDrops[0]?.x).toBe(20);
  });

  it("remet les Scraps à 0 en nouvelle run et ne les écrit pas dans SaveDataV1", () => {
    const game = createGame({ seed: 192, autoSpawn: false });
    expect(game.scraps).toBe(0);
    game.scraps = 14;
    const replay = createGame({ seed: 193, autoSpawn: false });
    expect(replay.scraps).toBe(0);
    expect(replay.scrapDrops).toHaveLength(0);

    const save = applyRunResult(createDefaultSave(), { kills: game.kills, timeMs: 12_000 });
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect("scraps" in save).toBe(false);
    expect("scraps" in save.stats).toBe(false);
    expect(JSON.stringify(save)).not.toContain("scraps");
  });
});
