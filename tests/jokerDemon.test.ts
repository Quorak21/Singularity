import { describe, expect, it } from "vitest";
import {
  CAPACITOR_OBJECT_ID,
  DEMON_CONTACT_DAMAGE,
  DEMON_SPAWN_MIN_DIST,
} from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { livingDemon, startJokerOutcome } from "../src/engine/joker";
import { spawnJokerNearPlayer } from "../src/engine/perks";
import { createGame, spawnBigBoss, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle(interact = false) {
  return { x: 0, y: 0, dash: false, interact };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.pickupRadius = 0;
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

describe("Le Démon", () => {
  it("fait apparaître Le Démon loin de l'exo même près du bord d'arène", () => {
    const game = createGame({ seed: 4001, autoSpawn: false });
    isolate(game);
    game.player.x = 1340;
    game.player.y = 0;
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    expect(demon).toBeDefined();
    const dist = Math.hypot((demon?.x ?? 0) - game.player.x, (demon?.y ?? 0) - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(DEMON_SPAWN_MIN_DIST);
    expect(dist).toBeGreaterThan(game.player.radius + (demon?.radius ?? 0) + 8);
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp);
  });

  it("varie le point d'apparition du Démon selon le tirage", () => {
    const positions = new Set<string>();
    for (let seed = 4100; seed < 4116; seed += 1) {
      const game = createGame({ seed, autoSpawn: false });
      isolate(game);
      game.player.x = 0;
      game.player.y = 0;
      startJokerOutcome(game, "demon");
      const demon = livingDemon(game);
      expect(demon).toBeDefined();
      if (!demon) {
        continue;
      }
      const dist = Math.hypot(demon.x - game.player.x, demon.y - game.player.y);
      expect(dist).toBeGreaterThanOrEqual(DEMON_SPAWN_MIN_DIST);
      positions.add(`${Math.round(demon.x)}:${Math.round(demon.y)}`);
    }
    expect(positions.size).toBeGreaterThan(1);
  });

  it("empêche Impulsion de cibler Le Démon et tire vers le Chasseur", () => {
    const game = createGame({ seed: 4002, autoSpawn: false, weaponId: "pulse" });
    game.autoSpawn = false;
    game.obstacles = [];
    game.player.pickupRadius = 0;
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    expect(demon).toBeDefined();
    if (demon) {
      demon.x = -80;
      demon.y = 0;
    }
    const hunter = spawnEnemy(game, "scrapDrone", 160, 0);
    hunter.hp = 10_000;
    hunter.maxHp = 10_000;
    let guard = 0;
    while (game.projectiles.length === 0 && guard < 40) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }
    const shot = game.projectiles.find((projectile) => projectile.owner === "player");
    expect(shot).toBeDefined();
    expect(shot?.vx ?? 0).toBeGreaterThan(0);
    expect(Math.abs(shot?.vy ?? 99)).toBeLessThan(40);
  });

  it("empêche l'Arc Tesla de cibler Le Démon et frappe le Chasseur", () => {
    const onlyDemon = createGame({ seed: 4020, autoSpawn: false, weaponId: "teslaArc" });
    onlyDemon.autoSpawn = false;
    onlyDemon.obstacles = [];
    onlyDemon.player.pickupRadius = 0;
    onlyDemon.player.hp = 10_000;
    onlyDemon.player.maxHp = 10_000;
    startJokerOutcome(onlyDemon, "demon");
    const loneDemon = livingDemon(onlyDemon);
    expect(loneDemon).toBeDefined();
    if (loneDemon) {
      loneDemon.x = 70;
      loneDemon.y = 0;
    }
    const demonHp = loneDemon?.hp ?? 0;
    for (let i = 0; i < 90; i += 1) {
      stepGame(onlyDemon, idle(), FIXED_DT);
    }
    expect(onlyDemon.chains).toHaveLength(0);
    expect(livingDemon(onlyDemon)?.hp).toBe(demonHp);

    const game = createGame({ seed: 4021, autoSpawn: false, weaponId: "teslaArc" });
    game.autoSpawn = false;
    game.obstacles = [];
    game.player.pickupRadius = 0;
    game.player.hp = 10_000;
    game.player.maxHp = 10_000;
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    expect(demon).toBeDefined();
    if (demon) {
      demon.x = 60;
      demon.y = 0;
    }
    const hunter = spawnEnemy(game, "scrapDrone", 150, 0);
    hunter.hp = 10_000;
    hunter.maxHp = 10_000;
    hunter.moveSpeed = 0;
    let guard = 0;
    while (game.chains.length === 0 && guard < 90) {
      if (demon) {
        demon.x = 60;
        demon.y = 0;
      }
      hunter.x = 150;
      hunter.y = 0;
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }
    expect(game.chains.length).toBeGreaterThan(0);
    expect(hunter.hp).toBeLessThan(10_000);
    expect(livingDemon(game)?.hp).toBe(livingDemon(game)?.maxHp);
    const bolt = game.chains[0];
    expect(bolt).toBeDefined();
    const hop = bolt?.points[1];
    expect(hop).toBeDefined();
    if (hop && demon) {
      expect(Math.hypot(hop.x - hunter.x, hop.y - hunter.y)).toBeLessThan(8);
      expect(Math.hypot(hop.x - demon.x, hop.y - demon.y)).toBeGreaterThan(20);
    }
  });

  it("n'applique pas les projectiles joueur au Démon", () => {
    const overlap = createGame({ seed: 4003, autoSpawn: false });
    isolate(overlap);
    startJokerOutcome(overlap, "demon");
    const overlapDemon = livingDemon(overlap);
    if (overlapDemon) {
      overlapDemon.x = 40;
      overlapDemon.y = 0;
    }
    overlap.projectiles.push({
      id: 11,
      x: 40,
      y: 0,
      vx: 120,
      vy: 0,
      damage: 40,
      radius: 10,
      lifeMs: 400,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    stepGame(overlap, idle(), FIXED_DT);
    expect(overlap.projectiles.length).toBeGreaterThan(0);
    expect(overlap.projectiles[0]?.hitIds ?? []).toHaveLength(0);
    expect(livingDemon(overlap)?.hp).toBe(livingDemon(overlap)?.maxHp);
  });

  it("retire Le Démon et encaisse les Scraps au sol à la victoire", () => {
    const game = createGame({ seed: 4004, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "demon");
    game.scrapDrops.push({ id: 90, x: 200, y: 0, value: 12, radius: 7 });
    const boss = spawnBigBoss(game, 400, 0);
    expect(boss).not.toBeNull();
    if (boss) {
      boss.hp = 0;
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("victory");
    expect(livingDemon(game)).toBeUndefined();
    expect(game.activeJokers).toHaveLength(0);
    expect(game.scraps).toBeGreaterThanOrEqual(12);
    expect(game.scrapDrops).toHaveLength(0);
  });

  it("n'applique pas le scaling temporel des dégâts au contact du Démon", () => {
    const early = createGame({ seed: 4012, autoSpawn: false });
    isolate(early);
    startJokerOutcome(early, "demon");
    const earlyDemon = livingDemon(early);
    const late = createGame({ seed: 4013, autoSpawn: false });
    isolate(late);
    late.timeMs = 20 * 60 * 1000;
    startJokerOutcome(late, "demon");
    const lateDemon = livingDemon(late);
    expect(earlyDemon?.contactDamage).toBeCloseTo(DEMON_CONTACT_DAMAGE);
    expect(lateDemon?.contactDamage).toBeCloseTo(earlyDemon?.contactDamage ?? 0);
  });

  it("récompense la survie du Démon si le Noyau Oméga tombe pendant la chasse", () => {
    const game = createGame({ seed: 4014, autoSpawn: false });
    isolate(game);
    startJokerOutcome(game, "demon");
    const objectsBefore = game.runObjects[CAPACITOR_OBJECT_ID] ?? 0;
    const boss = spawnBigBoss(game, 400, 0);
    if (boss) {
      boss.hp = 0;
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("victory");
    expect(livingDemon(game)).toBeUndefined();
    expect(game.runObjects[CAPACITOR_OBJECT_ID] ?? 0).toBeGreaterThan(objectsBefore);
    expect(game.scraps).toBeGreaterThan(0);
  });

  it("oublie une issue Joker forcée si le cadeau expire", () => {
    const joker = createGame({ seed: 4008, autoSpawn: false });
    isolate(joker);
    joker.devJokerOutcome = "demon";
    expect(spawnJokerNearPlayer(joker)?.perkId).toBe("joker");
    expect(joker.forcedJokerOutcome).toBe("demon");
    joker.perks = [];
    stepGame(joker, idle(), FIXED_DT);
    expect(joker.forcedJokerOutcome).toBeNull();
    expect(joker.perks).toHaveLength(0);
  });
});
