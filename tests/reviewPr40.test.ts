import { describe, expect, it } from "vitest";
import {
  CAPACITOR_OBJECT_ID,
  DEMON_CONTACT_DAMAGE,
  DEMON_SPAWN_DIST,
  DEMON_SPAWN_MIN_DIST,
  GOLDEN_MOB_ENEMY_ID,
  JACKPOT_ROLL_MS,
  MAP_STRUCTURE_CLEARANCE,
  MAX_ENEMIES,
  PERK_LIFE_MS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_SPAWN_MARGIN,
} from "../src/data";
import { isSafeChestPosition } from "../src/engine/chests";
import { spawnChallengeTerminalNearPlayer } from "../src/engine/challengeTerminal";
import { FIXED_DT } from "../src/engine/loop";
import { startJackpotRoll } from "../src/engine/jackpot";
import { livingDemon, startJokerOutcome } from "../src/engine/joker";
import { activateTimedPerk, forceJackpotNearPlayer, spawnJokerNearPlayer } from "../src/engine/perks";
import { spawnRadioTowerNearPlayer } from "../src/engine/radioTower";
import { currentEnemyCap } from "../src/engine/spawn";
import { createGame, spawnBigBoss, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState, ObstacleState } from "../src/engine/types";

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

function scrapGround(game: GameState): number {
  return game.scrapDrops.reduce((sum, scrap) => sum + scrap.value, 0);
}

function stepMs(game: GameState, ms: number): void {
  const steps = Math.ceil(ms / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    game.player.hp = Math.max(game.player.hp, 1);
    stepGame(game, idle(), FIXED_DT);
  }
}

describe("PR 40 — review et stabilisation", () => {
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

  it("empêche Impulsion, Arc Tesla et projectiles de cibler Le Démon", () => {
    const game = createGame({ seed: 4002, autoSpawn: false });
    game.autoSpawn = false;
    game.obstacles = [];
    game.player.pickupRadius = 0;
    startJokerOutcome(game, "demon");
    const demon = livingDemon(game);
    expect(demon).toBeDefined();
    if (demon) {
      demon.x = 80;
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

  it("crédite le Jackpot en fin de run même si les rouleaux tournent encore", () => {
    const death = createGame({ seed: 4005, autoSpawn: false });
    isolate(death);
    death.forcedJackpotTier = "petit";
    startJackpotRoll(death);
    const amount = death.jackpotRoll?.amount ?? 0;
    expect(amount).toBeGreaterThan(0);
    death.player.hp = 0;
    stepGame(death, idle(), FIXED_DT);
    expect(death.status).toBe("gameover");
    expect(death.scraps).toBe(amount);
    expect(scrapGround(death)).toBe(0);

    const victory = createGame({ seed: 4006, autoSpawn: false });
    isolate(victory);
    victory.forcedJackpotTier = "petit";
    startJackpotRoll(victory);
    const victoryAmount = victory.jackpotRoll?.amount ?? 0;
    const boss = spawnBigBoss(victory, 400, 0);
    if (boss) {
      boss.hp = 0;
    }
    stepGame(victory, idle(), FIXED_DT);
    expect(victory.status).toBe("victory");
    expect(victory.scraps).toBeGreaterThanOrEqual(victoryAmount);
    expect(JACKPOT_ROLL_MS).toBeGreaterThan(0);
  });

  it("oublie un palier Jackpot ou une issue Joker forcés si le cadeau expire", () => {
    const jackpot = createGame({ seed: 4007, autoSpawn: false });
    isolate(jackpot);
    expect(forceJackpotNearPlayer(jackpot)?.perkId).toBe("jackpot");
    expect(jackpot.forcedJackpotTier).toBe("jackpot");
    jackpot.perks = [];
    stepGame(jackpot, idle(), FIXED_DT);
    expect(jackpot.forcedJackpotTier).toBeNull();

    const joker = createGame({ seed: 4008, autoSpawn: false });
    isolate(joker);
    joker.devJokerOutcome = "demon";
    expect(spawnJokerNearPlayer(joker)?.perkId).toBe("joker");
    expect(joker.forcedJokerOutcome).toBe("demon");
    joker.perks = [];
    stepGame(joker, idle(), FIXED_DT);
    expect(joker.forcedJokerOutcome).toBeNull();
    expect(PERK_LIFE_MS).toBeGreaterThan(0);
  });

  it("fait échouer Zéro dégât même si une Nanoréparation soigne sur le même tick", () => {
    const game = createGame({ seed: 4009, autoSpawn: false });
    isolate(game);
    game.player.hp = 80;
    game.player.maxHp = 100;
    game.forcedChallengeId = "noDamage";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.activeChallenge?.id).toBe("noDamage");
    game.nanorepairs.push({
      id: 3,
      x: game.player.x,
      y: game.player.y,
      radius: 10,
      lifeMs: 5000,
    });
    spawnEnemy(game, "scrapDrone", game.player.x, game.player.y);
    stepGame(game, idle(), FIXED_DT);
    expect(game.activeChallenge).toBeNull();
    expect(game.challengeBanner).toBe("fail");
  });

  it("garde les Scraps de défi dans l'arène près du bord", () => {
    const game = createGame({ seed: 4010, autoSpawn: false });
    isolate(game);
    game.player.x = 1388;
    game.player.y = 0;
    game.forcedChallengeId = "noDash";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    terminal.x = 1388;
    terminal.y = 0;
    game.player.x = 1388;
    game.player.y = 0;
    stepGame(game, idle(true), FIXED_DT);
    stepMs(game, 20_200);
    expect(game.challengeBanner).toBe("success");
    expect(game.scrapDrops.length).toBeGreaterThan(0);
    for (const scrap of game.scrapDrops) {
      expect(Math.abs(scrap.x)).toBeLessThanOrEqual(1400 - scrap.radius + 0.5);
      expect(Math.abs(scrap.y)).toBeLessThanOrEqual(1400 - scrap.radius + 0.5);
    }
  });

  it("empêche coffres, tours et horde de se superposer aux structures de map", () => {
    const game = createGame({ seed: 4011, autoSpawn: false });
    isolate(game);
    game.chests = [];
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    expect(isSafeChestPosition(game, tower.x, tower.y)).toBe(false);
    expect(MAP_STRUCTURE_CLEARANCE).toBeGreaterThan(0);

    game.forcedChallengeId = "markedHorde";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    const minDist = RADIO_TOWER_CHARGE_RADIUS + RADIO_TOWER_SPAWN_MARGIN;
    const inside = game.enemies.filter(
      (enemy) => enemy.challengeMarked && Math.hypot(enemy.x - tower.x, enemy.y - tower.y) < minDist,
    );
    expect(inside).toHaveLength(0);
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
    expect(DEMON_SPAWN_DIST).toBe(600);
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

  it("empêche de charger une Tour radio à travers un obstacle", () => {
    const game = createGame({ seed: 4015, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    const wall: ObstacleState = {
      id: 77,
      kind: "wall",
      x: tower.x + 50,
      y: tower.y,
      halfWidth: 12,
      halfHeight: 80,
    };
    game.obstacles = [wall];
    game.player.x = tower.x + 100;
    game.player.y = tower.y;
    stepMs(game, 1500);
    expect(tower.chargeMs).toBe(0);
    expect(tower.charging).toBe(false);
  });

  it("fait échouer Zéro dégât quand le Bouclier absorbe un hit", () => {
    const game = createGame({ seed: 4016, autoSpawn: false });
    isolate(game);
    game.player.hp = 100;
    game.player.maxHp = 100;
    game.forcedChallengeId = "noDamage";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    activateTimedPerk(game, "bouclier");
    spawnEnemy(game, "scrapDrone", game.player.x, game.player.y);
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp);
    expect(game.activeChallenge).toBeNull();
    expect(game.challengeBanner).toBe("fail");
  });

  it("ouvre le coffre éphémère avec E même si un coffre à Scraps est plus proche", () => {
    const game = createGame({ seed: 4017, autoSpawn: false });
    isolate(game);
    game.forcedChallengeId = "ephemeralChest";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    const ephemeral = game.ephemeralChest;
    expect(ephemeral).not.toBeNull();
    if (!ephemeral) {
      return;
    }
    game.scraps = 0;
    game.chests = [{ id: 701, x: ephemeral.x + 8, y: ephemeral.y, radius: 18 }];
    game.player.x = ephemeral.x;
    game.player.y = ephemeral.y;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.activeChallenge).toBeNull();
    expect(game.challengeBanner).toBe("success");
    expect(game.chestsOpened).toBe(0);
  });

  it("ne compte pas le Mob doré ni la Horde marquée dans le plafond d'ennemis", () => {
    const game = createGame({ seed: 4018, autoSpawn: false });
    isolate(game);
    for (let i = 0; i < MAX_ENEMIES; i += 1) {
      spawnEnemy(game, "scrapDrone", 400 + (i % 20) * 8, 400 + Math.floor(i / 20) * 8);
    }
    expect(currentEnemyCap(game)).toBe(MAX_ENEMIES);
    game.forcedChallengeId = "goldenMob";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.enemies.some((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID)).toBe(true);
    expect(game.enemies.length).toBeGreaterThan(MAX_ENEMIES);
  });
});
