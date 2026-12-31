import { describe, expect, it } from "vitest";
import {
  DEMON_CONTACT_DAMAGE,
  DEMON_SPAWN_DIST,
  DEMON_SPAWN_MIN_DIST,
  JACKPOT_ROLL_MS,
  MAP_STRUCTURE_CLEARANCE,
  PERK_LIFE_MS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_SPAWN_MARGIN,
} from "../src/data";
import { isSafeChestPosition } from "../src/engine/chests";
import { spawnChallengeTerminalNearPlayer } from "../src/engine/challengeTerminal";
import { FIXED_DT } from "../src/engine/loop";
import { startJackpotRoll } from "../src/engine/jackpot";
import { livingDemon, startJokerOutcome } from "../src/engine/joker";
import { forceJackpotNearPlayer, spawnJokerNearPlayer } from "../src/engine/perks";
import { spawnRadioTowerNearPlayer } from "../src/engine/radioTower";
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
});
