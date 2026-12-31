import { describe, expect, it } from "vitest";
import {
  GOLDEN_MOB_ENEMY_ID,
  MAP_STRUCTURE_CLEARANCE,
  MAX_ENEMIES,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_SPAWN_MARGIN,
} from "../src/data";
import { isSafeChestPosition } from "../src/engine/chests";
import { spawnChallengeTerminalNearPlayer } from "../src/engine/challengeTerminal";
import { FIXED_DT } from "../src/engine/loop";
import { activateTimedPerk } from "../src/engine/perks";
import { spawnRadioTowerNearPlayer } from "../src/engine/radioTower";
import { currentEnemyCap } from "../src/engine/spawn";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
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

function stepMs(game: GameState, ms: number): void {
  const steps = Math.ceil(ms / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    game.player.hp = Math.max(game.player.hp, 1);
    stepGame(game, idle(), FIXED_DT);
  }
}

describe("Terminaux de défi — stabilisation", () => {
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

  it("n'échoue pas Zéro dégât pour un hit reçu avant l'activation sur le même tick", () => {
    const game = createGame({ seed: 4022, autoSpawn: false });
    isolate(game);
    game.forcedChallengeId = "noDamage";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    spawnEnemy(game, "scrapDrone", game.player.x, game.player.y);
    const hp = game.player.hp;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.player.hp).toBeLessThan(hp);
    expect(game.activeChallenge?.id).toBe("noDamage");
    expect(game.challengeBanner).toBeNull();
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
    expect(isSafeChestPosition(game, tower.x + MAP_STRUCTURE_CLEARANCE - 8, tower.y)).toBe(false);

    game.forcedChallengeId = "markedHorde";
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    expect(Math.hypot(terminal.x - tower.x, terminal.y - tower.y)).toBeGreaterThanOrEqual(
      MAP_STRUCTURE_CLEARANCE,
    );
    game.player.x = terminal.x;
    game.player.y = terminal.y;
    stepGame(game, idle(true), FIXED_DT);
    const minDist = RADIO_TOWER_CHARGE_RADIUS + RADIO_TOWER_SPAWN_MARGIN;
    const inside = game.enemies.filter(
      (enemy) => enemy.challengeMarked && Math.hypot(enemy.x - tower.x, enemy.y - tower.y) < minDist,
    );
    expect(inside).toHaveLength(0);
    expect(game.enemies.some((enemy) => enemy.challengeMarked)).toBe(true);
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
