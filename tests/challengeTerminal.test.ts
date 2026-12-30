import { describe, expect, it } from "vitest";
import {
  CAPACITOR_OBJECT_ID,
  CHALLENGE_CHEST_DURATION_MS,
  CHALLENGE_CHEST_SPAWN_MAX_DIST,
  CHALLENGE_CHEST_SPAWN_MIN_DIST,
  CHALLENGE_GOLDEN_DURATION_MS,
  CHALLENGE_HORDE_COUNT_MAX,
  CHALLENGE_HORDE_COUNT_MIN,
  CHALLENGE_HORDE_DURATION_MS,
  CHALLENGE_NO_DAMAGE_DURATION_MS,
  CHALLENGE_NO_DASH_DURATION_MS,
  CHALLENGE_OBJECT_POOL,
  CHALLENGE_TERMINAL_FIRST_MS,
  CHALLENGE_TERMINAL_INTERVAL_MS,
  CHALLENGE_TERMINAL_MAX_UNUSED,
  CHALLENGE_TERMINAL_SPAWN_MARGIN,
  CHALLENGE_TERMINAL_SPAWN_MAX_DIST,
  CHALLENGE_TERMINAL_SPAWN_MIN_DIST,
  CHALLENGE_TERMINAL_ZONE_RADIUS,
  CHALLENGE_GOLDEN_SPEED_RATIO,
  CHALLENGE_GOLDEN_STUCK_MS,
  GOLDEN_MOB_ENEMY_ID,
  MINI_BOSS_TIME_MS,
  RADIO_TOWER_FIRST_MS,
  challengeTerminalOverlapsBossWindow,
} from "../src/data";
import { goldenFleeSpeed } from "../src/engine/flee";
import { enemyMoveSpeed } from "../src/engine/support";
import {
  countUnusedChallengeTerminals,
  cycleForcedChallenge,
  isChallengeTerminalInsideArena,
  spawnChallengeTerminal,
  spawnChallengeTerminalNearPlayer,
} from "../src/engine/challengeTerminal";
import { FIXED_DT } from "../src/engine/loop";
import { circleHitsAnyObstacle } from "../src/engine/obstacles";
import { spawnEnemy, spawnFormationById, tickSpawnDirector } from "../src/engine/spawn";
import { drainSfxCues } from "../src/engine/sfx";
import { createGame, stepGame } from "../src/engine/simulation";
import type { ChallengeTerminal, GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false, interact: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function stepMs(game: GameState, durationMs: number, input = idle()): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, input, FIXED_DT);
  }
}

function standOnTerminal(game: GameState, terminal: ChallengeTerminal): void {
  game.player.x = terminal.x;
  game.player.y = terminal.y;
}

function activateForced(game: GameState, challengeId: GameState["forcedChallengeId"]): void {
  game.forcedChallengeId = challengeId;
  const terminal = spawnChallengeTerminalNearPlayer(game);
  expect(terminal).not.toBeNull();
  if (!terminal) {
    return;
  }
  standOnTerminal(game, terminal);
  stepGame(game, { x: 0, y: 0, dash: false, interact: true }, FIXED_DT);
}

describe("Terminaux de défi", () => {
  it("apparaît vers 05:00, décalé de la Tour radio, plafond de 3 inutilisés", () => {
    expect(CHALLENGE_TERMINAL_FIRST_MS).toBe(300_000);
    expect(CHALLENGE_TERMINAL_FIRST_MS).not.toBe(RADIO_TOWER_FIRST_MS);
    expect(CHALLENGE_TERMINAL_INTERVAL_MS).toBe(240_000);
    expect(CHALLENGE_TERMINAL_MAX_UNUSED).toBe(3);

    const game = createGame({ seed: 3501, autoSpawn: true });
    isolate(game);
    game.autoSpawn = true;
    game.timeMs = CHALLENGE_TERMINAL_FIRST_MS - 50;
    stepGame(game, idle(), FIXED_DT);
    expect(game.challengeTerminals).toHaveLength(0);

    game.timeMs = CHALLENGE_TERMINAL_FIRST_MS;
    stepGame(game, idle(), FIXED_DT);
    expect(game.challengeTerminals).toHaveLength(1);
    const first = game.challengeTerminals[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }
    expect(isChallengeTerminalInsideArena(first.x, first.y)).toBe(true);
    expect(circleHitsAnyObstacle(game.obstacles, first.x, first.y, first.bodyRadius)).toBe(false);
    const dist = Math.hypot(first.x - game.player.x, first.y - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(CHALLENGE_TERMINAL_SPAWN_MIN_DIST * 0.72);
    expect(dist).toBeLessThanOrEqual(CHALLENGE_TERMINAL_SPAWN_MAX_DIST + 8);

    game.timeMs = CHALLENGE_TERMINAL_FIRST_MS + CHALLENGE_TERMINAL_INTERVAL_MS;
    stepGame(game, idle(), FIXED_DT);
    expect(countUnusedChallengeTerminals(game)).toBe(2);

    game.timeMs = CHALLENGE_TERMINAL_FIRST_MS + CHALLENGE_TERMINAL_INTERVAL_MS * 2;
    stepGame(game, idle(), FIXED_DT);
    expect(countUnusedChallengeTerminals(game)).toBe(3);

    game.timeMs = CHALLENGE_TERMINAL_FIRST_MS + CHALLENGE_TERMINAL_INTERVAL_MS * 3;
    stepGame(game, idle(), FIXED_DT);
    expect(countUnusedChallengeTerminals(game)).toBe(3);
  });

  it("laisse un terminal inutilisé sur la map jusqu'à activation", () => {
    const game = createGame({ seed: 3521, autoSpawn: false });
    isolate(game);
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x + 220;
    game.player.y = terminal.y;
    stepMs(game, 61_000);
    expect(game.challengeTerminals).toHaveLength(1);
    expect(game.challengeTerminals[0]?.activated).toBe(false);
    expect(game.challengeTerminals[0]?.fadeOutMs).toBe(0);
  });

  it("reporte le spawn dans les 20 s autour de 10:00 et 20:00", () => {
    expect(challengeTerminalOverlapsBossWindow(MINI_BOSS_TIME_MS)).toBe(true);
    const game = createGame({ seed: 3502, autoSpawn: true });
    isolate(game);
    game.autoSpawn = true;
    game.timeMs = MINI_BOSS_TIME_MS - 5000;
    game.nextChallengeTerminalMs = game.timeMs;
    stepGame(game, idle(), FIXED_DT);
    expect(game.challengeTerminals).toHaveLength(0);
    expect(game.nextChallengeTerminalMs).toBeGreaterThan(MINI_BOSS_TIME_MS);

    game.timeMs = game.nextChallengeTerminalMs;
    stepGame(game, idle(), FIXED_DT);
    expect(game.challengeTerminals).toHaveLength(1);
  });

  it("interdit tout spawn d'ennemi dans le rayon du terminal et sa marge", () => {
    const game = createGame({ seed: 3503, autoSpawn: false });
    isolate(game);
    game.timeMs = 180_000;
    const terminal = spawnChallengeTerminalNearPlayer(game);
    expect(terminal).not.toBeNull();
    if (!terminal) {
      return;
    }
    game.player.x = terminal.x + terminal.zoneRadius + 80;
    game.player.y = terminal.y;
    game.spawnBudget = 40;
    game.specialistBudget = 20;
    const minDist = CHALLENGE_TERMINAL_ZONE_RADIUS + CHALLENGE_TERMINAL_SPAWN_MARGIN;
    for (let i = 0; i < 90; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }
    spawnFormationById(game, "essaim");
    expect(game.enemies.length).toBeGreaterThan(0);
    for (const enemy of game.enemies) {
      expect(Math.hypot(enemy.x - terminal.x, enemy.y - terminal.y)).toBeGreaterThanOrEqual(minDist);
    }
  });

  it("active avec E, lance un défi et fait disparaître le terminal", () => {
    const game = createGame({ seed: 3504, autoSpawn: false });
    isolate(game);
    activateForced(game, "noDamage");
    expect(game.activeChallenge?.id).toBe("noDamage");
    expect(game.challengeTerminals[0]?.activated).toBe(true);
    expect(game.challengeTerminals[0]?.fadeOutMs).toBeGreaterThan(0);
    stepMs(game, 500);
    expect(game.challengeTerminals).toHaveLength(0);

    const fail = createGame({ seed: 3522, autoSpawn: false });
    isolate(fail);
    activateForced(fail, "noDash");
    stepGame(fail, { x: 1, y: 0, dash: true, interact: false }, FIXED_DT);
    expect(fail.challengeBanner).toBe("fail");
    stepMs(fail, 500);
    expect(fail.challengeTerminals).toHaveLength(0);
  });

  it("n'enchaîne pas deux fois de suite le même type de défi", () => {
    const game = createGame({ seed: 3505, autoSpawn: false });
    isolate(game);
    activateForced(game, "noDash");
    expect(game.lastChallengeId).toBe("noDash");
    stepGame(game, { x: 1, y: 0, dash: true, interact: false }, FIXED_DT);
    expect(game.activeChallenge).toBeNull();
    game.forcedChallengeId = null;
    const second = spawnChallengeTerminalNearPlayer(game);
    expect(second).not.toBeNull();
    if (!second) {
      return;
    }
    standOnTerminal(game, second);
    stepGame(game, { x: 0, y: 0, dash: false, interact: true }, FIXED_DT);
    const nextChallenge = game.activeChallenge;
    expect(nextChallenge).not.toBeNull();
    expect(nextChallenge?.id).not.toBe("noDash");
  });

  it("réussit Horde marquée si tous les mobs marqués tombent à temps", () => {
    const game = createGame({ seed: 3506, autoSpawn: false });
    isolate(game);
    activateForced(game, "markedHorde");
    expect(game.activeChallenge?.id).toBe("markedHorde");
    const marked = game.enemies.filter((enemy) => enemy.challengeMarked);
    expect(marked.length).toBeGreaterThanOrEqual(CHALLENGE_HORDE_COUNT_MIN);
    expect(marked.length).toBeLessThanOrEqual(CHALLENGE_HORDE_COUNT_MAX);
    for (const enemy of marked) {
      enemy.hp = 0;
    }
    stepGame(game, idle(), FIXED_DT);
    expect(game.activeChallenge).toBeNull();
    expect(game.challengeBanner).toBe("success");
    expect(CHALLENGE_OBJECT_POOL).toContain(CAPACITOR_OBJECT_ID);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);
    expect(game.scrapDrops.length).toBeGreaterThan(0);
    expect(game.sfxCues.some((cue) => cue.id === "challengeSuccess")).toBe(true);
    drainSfxCues(game);
  });

  it("échoue Horde marquée si le chrono expire", () => {
    const game = createGame({ seed: 3507, autoSpawn: false });
    isolate(game);
    game.invincible = true;
    activateForced(game, "markedHorde");
    stepMs(game, CHALLENGE_HORDE_DURATION_MS + 50);
    expect(game.activeChallenge).toBeNull();
    expect(game.challengeBanner).toBe("fail");
    expect(game.runObjects[CAPACITOR_OBJECT_ID] ?? 0).toBe(0);
  });

  it("réussit Zéro dégât après 15 s sans perte de PV, et échoue au premier dégât", () => {
    const success = createGame({ seed: 3508, autoSpawn: false });
    isolate(success);
    activateForced(success, "noDamage");
    stepMs(success, CHALLENGE_NO_DAMAGE_DURATION_MS + 50);
    expect(success.challengeBanner).toBe("success");

    const fail = createGame({ seed: 3509, autoSpawn: false });
    isolate(fail);
    activateForced(fail, "noDamage");
    spawnEnemy(fail, "scrapDrone", fail.player.x, fail.player.y);
    stepGame(fail, idle(), FIXED_DT);
    expect(fail.player.hp).toBeLessThan(fail.player.maxHp);
    expect(fail.activeChallenge).toBeNull();
    expect(fail.challengeBanner).toBe("fail");
  });

  it("réussit Pas de dash en survivant 20 s, et échoue dès qu'un dash part", () => {
    const success = createGame({ seed: 3510, autoSpawn: false });
    isolate(success);
    activateForced(success, "noDash");
    stepMs(success, CHALLENGE_NO_DASH_DURATION_MS + 50);
    expect(success.challengeBanner).toBe("success");

    const fail = createGame({ seed: 3511, autoSpawn: false });
    isolate(fail);
    activateForced(fail, "noDash");
    stepGame(fail, { x: 1, y: 0, dash: true, interact: false }, FIXED_DT);
    expect(fail.player.dashing).toBe(true);
    expect(fail.activeChallenge).toBeNull();
    expect(fail.challengeBanner).toBe("fail");
  });

  it("réussit Coffre éphémère en l'ouvrant avec E, et échoue s'il disparaît", () => {
    const success = createGame({ seed: 3512, autoSpawn: false });
    isolate(success);
    activateForced(success, "ephemeralChest");
    const chest = success.ephemeralChest;
    expect(chest).not.toBeNull();
    if (!chest) {
      return;
    }
    const dist = Math.hypot(chest.x - success.player.x, chest.y - success.player.y);
    expect(dist).toBeGreaterThanOrEqual(CHALLENGE_CHEST_SPAWN_MIN_DIST - 1);
    expect(dist).toBeLessThanOrEqual(CHALLENGE_CHEST_SPAWN_MAX_DIST + 1);
    success.player.x = chest.x;
    success.player.y = chest.y;
    stepGame(success, { x: 0, y: 0, dash: false, interact: true }, FIXED_DT);
    expect(success.challengeBanner).toBe("success");
    expect(success.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);

    const fail = createGame({ seed: 3513, autoSpawn: false });
    isolate(fail);
    activateForced(fail, "ephemeralChest");
    expect(fail.ephemeralChest).not.toBeNull();
    stepMs(fail, CHALLENGE_CHEST_DURATION_MS + 50);
    expect(fail.challengeBanner).toBe("fail");
    expect(fail.runObjects[CAPACITOR_OBJECT_ID] ?? 0).toBe(0);
  });

  it("réussit Mob doré en le détruisant, et échoue si le chrono expire", () => {
    const success = createGame({ seed: 3514, autoSpawn: false });
    isolate(success);
    activateForced(success, "goldenMob");
    const golden = success.enemies.find((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID);
    expect(golden).toBeDefined();
    if (!golden) {
      return;
    }
    expect(golden.contactDamage).toBe(0);
    expect(enemyMoveSpeed(success, golden)).toBeCloseTo(
      success.player.moveSpeed * CHALLENGE_GOLDEN_SPEED_RATIO,
    );
    expect(goldenFleeSpeed(success)).toBeLessThan(success.player.moveSpeed);
    const before = Math.hypot(golden.x - success.player.x, golden.y - success.player.y);
    stepMs(success, 400);
    const afterEnemy = success.enemies.find((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID);
    expect(afterEnemy).toBeDefined();
    if (afterEnemy) {
      const after = Math.hypot(afterEnemy.x - success.player.x, afterEnemy.y - success.player.y);
      expect(after).toBeGreaterThan(before);
      afterEnemy.hp = 0;
    }
    stepGame(success, idle(), FIXED_DT);
    expect(success.challengeBanner).toBe("success");

    const fail = createGame({ seed: 3515, autoSpawn: false });
    isolate(fail);
    activateForced(fail, "goldenMob");
    stepMs(fail, CHALLENGE_GOLDEN_DURATION_MS + 50);
    expect(fail.challengeBanner).toBe("fail");
    expect(fail.enemies.some((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID)).toBe(false);
  });

  it("empêche le Mob doré de rester coincé dans un coin ou contre un obstacle", () => {
    const corner = createGame({ seed: 3519, autoSpawn: false });
    isolate(corner);
    corner.invincible = true;
    const maxX = 1400 - 13;
    const maxY = 1400 - 13;
    const golden = spawnEnemy(corner, GOLDEN_MOB_ENEMY_ID, maxX, maxY);
    corner.player.x = maxX - 80;
    corner.player.y = maxY - 80;
    const startCornerDist = Math.hypot(golden.x - maxX, golden.y - maxY);
    expect(startCornerDist).toBeLessThan(1);
    stepMs(corner, 1800);
    const escaped = corner.enemies.find((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID);
    expect(escaped).toBeDefined();
    if (!escaped) {
      return;
    }
    const leftCorner = Math.hypot(escaped.x - maxX, escaped.y - maxY);
    expect(leftCorner).toBeGreaterThan(40);
    expect(escaped.fleeStuckMs).toBeLessThan(CHALLENGE_GOLDEN_STUCK_MS + 200);

    const blocked = createGame({ seed: 3520, autoSpawn: false });
    isolate(blocked);
    blocked.invincible = true;
    blocked.obstacles = [
      {
        id: 1,
        kind: "block",
        x: 220,
        y: 0,
        halfWidth: 40,
        halfHeight: 70,
      },
    ];
    const pinned = spawnEnemy(blocked, GOLDEN_MOB_ENEMY_ID, 168, 0);
    blocked.player.x = 80;
    blocked.player.y = 0;
    const startX = pinned.x;
    const startY = pinned.y;
    stepMs(blocked, 1600);
    const free = blocked.enemies.find((enemy) => enemy.defId === GOLDEN_MOB_ENEMY_ID);
    expect(free).toBeDefined();
    if (!free) {
      return;
    }
    expect(Math.hypot(free.x - startX, free.y - startY)).toBeGreaterThan(36);
    expect(Math.abs(free.y - startY) + Math.abs(free.x - startX)).toBeGreaterThan(36);
  });

  it("laisse Dash et F1 inchangés : F1 n'achève ni ne fait échouer un défi tout seul", () => {
    const game = createGame({ seed: 3516, autoSpawn: false });
    isolate(game);
    game.invincible = true;
    activateForced(game, "noDamage");
    spawnEnemy(game, "scrapDrone", game.player.x, game.player.y);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(game.player.maxHp);
    expect(game.activeChallenge?.id).toBe("noDamage");
    expect(game.challengeBanner).toBeNull();

    const dashGame = createGame({ seed: 3517, autoSpawn: false });
    isolate(dashGame);
    dashGame.invincible = true;
    activateForced(dashGame, "noDash");
    stepGame(dashGame, { x: 1, y: 0, dash: true, interact: false }, FIXED_DT);
    expect(dashGame.challengeBanner).toBe("fail");
  });

  it("spawn un terminal près du joueur et cycle le type forcé, sans dépasser 3 terminaux", () => {
    const game = createGame({ seed: 3518, autoSpawn: false });
    isolate(game);
    expect(spawnChallengeTerminalNearPlayer(game)).not.toBeNull();
    expect(cycleForcedChallenge(game)).toBe("markedHorde");
    expect(cycleForcedChallenge(game)).toBe("noDamage");
    expect(spawnChallengeTerminalNearPlayer(game)).not.toBeNull();
    expect(spawnChallengeTerminalNearPlayer(game)).not.toBeNull();
    expect(countUnusedChallengeTerminals(game)).toBe(3);
    expect(spawnChallengeTerminalNearPlayer(game)).toBeNull();
    expect(spawnChallengeTerminal(game)).toBeNull();
  });
});
