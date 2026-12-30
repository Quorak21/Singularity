import { describe, expect, it } from "vitest";
import {
  SCRAP_CHEST_COUNT,
  WEAPONS,
  masteryXpRequiredForLevel,
} from "../src/data";
import type { LevelUpChoice } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import { tickSpawnDirector } from "../src/engine/spawn";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function teslaOffer(): LevelUpChoice {
  return {
    id: "equip-teslaArc",
    kind: "weapon",
    name: "Arc Tesla",
    description: "",
    pieceKind: "weapon",
    pieceId: "teslaArc",
    rarity: "none",
    fromLevel: 0,
    toLevel: 1,
    effects: [],
  };
}

function killOneHunter(game: GameState): void {
  const enemy = spawnEnemy(game, "scrapDrone", 400, 0);
  enemy.hp = 0;
  stepGame(game, idle(), FIXED_DT);
}

describe("PR 20 — review et stabilisation", () => {
  it("fige les bonus de maîtrise au début de run, y compris pour une arme équipée plus tard", () => {
    const startMastery = {
      pulse: { xp: masteryXpRequiredForLevel(9) - 8, level: 9, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    };
    const game = createGame({
      seed: 2001,
      autoSpawn: false,
      weaponMastery: startMastery,
    });
    const pulseDamage = game.weapons[0]?.damage ?? 0;
    killOneHunter(game);
    expect(game.weaponMastery.pulse?.level).toBe(10);
    expect(game.weapons[0]?.damage).toBe(pulseDamage);
    expect(game.sharedBonuses.weaponDamage).toBe(0);

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [teslaOffer()];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    const tesla = game.weapons.find((weapon) => weapon.id === "teslaArc");
    const fresh = createGame({
      seed: 2001,
      autoSpawn: false,
      weaponId: "teslaArc",
      weaponMastery: {
        pulse: { xp: 0, level: 9, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    expect(tesla?.damage).toBeCloseTo(fresh.weapons[0]?.damage ?? 0);
    expect(WEAPONS.teslaArc?.damage).toBe(11);
  });

  it("n'active pas la régénération de Bastion avant la run suivante", () => {
    const game = createGame({
      seed: 2002,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: masteryXpRequiredForLevel(9) - 8, level: 9 },
      },
    });
    game.weapons = [];
    game.player.hp = 50;
    killOneHunter(game);
    expect(game.chassisMastery.bastion?.level).toBe(10);
    expect(game.sharedBonuses.hpRegenPerSec).toBe(0);

    const hp = game.player.hp;
    for (let i = 0; i < 60; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.player.hp).toBeCloseTo(hp);
  });

  it("garde le soin de Nanoréparation figé sur les bonus de début de run", () => {
    const game = createGame({
      seed: 2003,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: masteryXpRequiredForLevel(19) - 8, level: 19 },
      },
    });
    game.weapons = [];
    game.player.hp = 40;
    killOneHunter(game);
    expect(game.chassisMastery.bastion?.level).toBe(20);
    expect(game.sharedBonuses.nanorepairHeal).toBe(0);

    game.player.hp = 40;
    game.nanorepairs.push({
      id: 90,
      x: game.player.x,
      y: game.player.y,
      radius: 8,
      lifeMs: 1000,
    });
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBeGreaterThanOrEqual(55);
    expect(game.player.hp).toBeLessThan(56);
  });

  it("touche au contact et au projectile un ennemi plus large près d'une frontière de cellule", () => {
    const contact = createGame({ seed: 2004, autoSpawn: false });
    contact.weapons = [];
    contact.player.x = 40;
    contact.player.y = 0;
    const brute = spawnEnemy(contact, "scrapDrone", 65, 0);
    brute.radius = 24;
    const hp = contact.player.hp;
    stepGame(contact, idle(), FIXED_DT);
    expect(contact.player.hp).toBe(hp - brute.contactDamage);

    const shot = createGame({ seed: 2005, autoSpawn: false });
    shot.weapons = [];
    const target = spawnEnemy(shot, "scrapDrone", 65, 0);
    target.radius = 24;
    target.hp = 80;
    target.maxHp = 80;
    shot.projectiles.push({
      id: 77,
      x: 40,
      y: 0,
      vx: 0,
      vy: 0,
      damage: 10,
      radius: 4,
      lifeMs: 400,
      color: 0xff_ff_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "player",
    });
    stepGame(shot, idle(), FIXED_DT);
    expect(shot.enemies[0]?.hp).toBe(70);
  });

  it("ne lance pas une formation avant son déblocage", () => {
    const game = createGame({ seed: 2006, autoSpawn: false });
    game.weapons = [];
    game.timeMs = 1000;
    game.nextFormationMs = 0;
    game.spawnBudget = 0;
    game.specialistBudget = 0;
    tickSpawnDirector(game, FIXED_DT);
    expect(game.formationCount).toBe(0);
    expect(game.enemies).toHaveLength(0);
  });

  it("replace les coffres pour conserver 3 coffres actifs", () => {
    const game = createGame({ seed: 2007, autoSpawn: false });
    const chest = game.chests[0];
    expect(chest).toBeDefined();
    if (!chest) {
      return;
    }
    game.player.x = chest.x;
    game.player.y = chest.y;
    game.scraps = 25;
    stepGame(game, { x: 0, y: 0, interact: true }, FIXED_DT);
    expect(game.chestsOpened).toBe(1);
    expect(game.chests).toHaveLength(SCRAP_CHEST_COUNT);
  });

  it("garde les i-frames pendant toute la durée du dash, dernière frame comprise", () => {
    const game = createGame({ seed: 2008, autoSpawn: false });
    game.weapons = [];
    const enemy = spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);

    let guard = 0;
    while (game.player.dashing && game.player.dashMs > 0 && guard < 20) {
      enemy.x = game.player.x;
      enemy.y = game.player.y;
      enemy.contactCooldownMs = 0;
      stepGame(game, idle(), FIXED_DT);
      expect(game.player.hp).toBe(hp);
      guard += 1;
    }

    expect(game.player.dashMs).toBe(0);
    expect(game.player.dashing).toBe(true);
    enemy.x = game.player.x;
    enemy.y = game.player.y;
    enemy.contactCooldownMs = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.dashing).toBe(false);
    expect(game.player.hp).toBeLessThan(hp);
  });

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

  it("sépare deux ennemis empilés au même point", () => {
    const game = createGame({ seed: 2010, autoSpawn: false });
    game.weapons = [];
    const a = spawnEnemy(game, "scrapDrone", 80, 0);
    const b = spawnEnemy(game, "scrapDrone", 80, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0);
  });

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
});
