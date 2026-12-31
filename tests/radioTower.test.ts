import { describe, expect, it } from "vitest";
import {
  CAPACITOR_OBJECT_ID,
  MINI_BOSS_TIME_MS,
  RADIO_TOWER_CHARGE_MS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_SPAWN_MARGIN,
  formatRadioTowerChargeHud,
  RADIO_TOWER_FIRST_MS,
  RADIO_TOWER_INTERVAL_MS,
  RADIO_TOWER_BOSS_WINDOW_MS,
  RADIO_TOWER_MAX_ACTIVE,
  RADIO_TOWER_OBJECT_POOL,
  RADIO_TOWER_SPAWN_MAX_DIST,
  RADIO_TOWER_SPAWN_MIN_DIST,
  radioTowerOverlapsBossWindow,
} from "../src/data";
import { startDynamicEvent } from "../src/engine/events";
import { FIXED_DT } from "../src/engine/loop";
import { circleHitsAnyObstacle } from "../src/engine/obstacles";
import {
  completeRadioTowerCharge,
  countActiveRadioTowers,
  isRadioTowerInsideArena,
  spawnRadioTower,
  spawnRadioTowerNearPlayer,
} from "../src/engine/radioTower";
import {
  spawnEliteNearPlayer,
  spawnFormationById,
  tickSpawnDirector,
} from "../src/engine/spawn";
import { drainSfxCues } from "../src/engine/sfx";
import { createGame, stepGame } from "../src/engine/simulation";
import type { GameState, RadioTower } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
  game.invincible = true;
}

function stepMs(game: GameState, durationMs: number): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, idle(), FIXED_DT);
  }
}

function standInTower(game: GameState, tower: RadioTower): void {
  game.player.x = tower.x;
  game.player.y = tower.y;
}

function standOutsideTower(game: GameState, tower: RadioTower): void {
  game.player.x = tower.x + tower.chargeRadius + 40;
  game.player.y = tower.y;
}

describe("Tour radio", () => {
  it("apparaît vers 03:00 puis environ toutes les 4 min, sans dépasser 3 tours inachevées", () => {
    expect(RADIO_TOWER_FIRST_MS).toBe(180_000);
    expect(RADIO_TOWER_INTERVAL_MS).toBe(240_000);
    expect(RADIO_TOWER_MAX_ACTIVE).toBe(3);
    expect(RADIO_TOWER_CHARGE_MS).toBe(7000);
    expect(formatRadioTowerChargeHud(3500)).toBe("3.5 s");

    const game = createGame({ seed: 3401, autoSpawn: true });
    isolate(game);
    game.autoSpawn = true;
    game.timeMs = RADIO_TOWER_FIRST_MS - 50;
    stepGame(game, idle(), FIXED_DT);
    expect(game.radioTowers).toHaveLength(0);

    game.timeMs = RADIO_TOWER_FIRST_MS;
    stepGame(game, idle(), FIXED_DT);
    expect(game.radioTowers).toHaveLength(1);
    const first = game.radioTowers[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }
    expect(isRadioTowerInsideArena(first.x, first.y)).toBe(true);
    expect(circleHitsAnyObstacle(game.obstacles, first.x, first.y, first.bodyRadius)).toBe(false);
    const dist = Math.hypot(first.x - game.player.x, first.y - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(RADIO_TOWER_SPAWN_MIN_DIST * 0.72);
    expect(dist).toBeLessThanOrEqual(RADIO_TOWER_SPAWN_MAX_DIST + 8);
    expect(game.radioTowerHudMs).toBeGreaterThan(0);

    game.timeMs = RADIO_TOWER_FIRST_MS + RADIO_TOWER_INTERVAL_MS;
    stepGame(game, idle(), FIXED_DT);
    expect(countActiveRadioTowers(game)).toBe(2);

    game.timeMs = RADIO_TOWER_FIRST_MS + RADIO_TOWER_INTERVAL_MS * 2;
    stepGame(game, idle(), FIXED_DT);
    expect(countActiveRadioTowers(game)).toBe(3);

    game.timeMs = RADIO_TOWER_FIRST_MS + RADIO_TOWER_INTERVAL_MS * 3;
    stepGame(game, idle(), FIXED_DT);
    expect(countActiveRadioTowers(game)).toBe(3);
    expect(game.radioTowers).toHaveLength(3);
  });

  it("reporte le spawn dans les 20 s autour de 10:00 et 20:00", () => {
    expect(radioTowerOverlapsBossWindow(MINI_BOSS_TIME_MS)).toBe(true);
    expect(radioTowerOverlapsBossWindow(MINI_BOSS_TIME_MS - 20_000)).toBe(true);
    expect(radioTowerOverlapsBossWindow(MINI_BOSS_TIME_MS + 20_000)).toBe(true);
    expect(radioTowerOverlapsBossWindow(MINI_BOSS_TIME_MS - (RADIO_TOWER_BOSS_WINDOW_MS + 1))).toBe(
      false,
    );

    const game = createGame({ seed: 3402, autoSpawn: true });
    isolate(game);
    game.autoSpawn = true;
    game.timeMs = MINI_BOSS_TIME_MS - 5000;
    game.nextRadioTowerMs = game.timeMs;
    stepGame(game, idle(), FIXED_DT);
    expect(game.radioTowers).toHaveLength(0);
    expect(game.nextRadioTowerMs).toBeGreaterThan(MINI_BOSS_TIME_MS);

    game.timeMs = game.nextRadioTowerMs;
    stepGame(game, idle(), FIXED_DT);
    expect(game.radioTowers).toHaveLength(1);
  });

  it("laisse une tour inutilisée jusqu'à la fin de la run", () => {
    const game = createGame({ seed: 3403, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    standOutsideTower(game, tower!);
    stepMs(game, 61_000);
    expect(game.radioTowers).toHaveLength(1);
    expect(game.radioTowers[0]?.fadeOutMs).toBe(0);
  });

  it("charge seulement dans le rayon et remet la charge à 0 en sortant", () => {
    const game = createGame({ seed: 3404, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }

    standOutsideTower(game, tower);
    stepMs(game, 1500);
    expect(tower.chargeMs).toBe(0);

    standInTower(game, tower);
    stepMs(game, 2500);
    expect(tower.chargeMs).toBeGreaterThan(2000);
    expect(tower.charging).toBe(true);
    const charged = tower.chargeMs;

    standOutsideTower(game, tower);
    stepGame(game, idle(), FIXED_DT);
    expect(tower.chargeMs).toBe(0);
    expect(tower.charging).toBe(false);
    expect(tower.displayChargeMs).toBeGreaterThan(0);
    expect(tower.displayChargeMs).toBeLessThan(charged);

    stepMs(game, 500);
    expect(tower.displayChargeMs).toBe(0);

    standInTower(game, tower);
    stepMs(game, 1200);
    expect(tower.chargeMs).toBeGreaterThan(800);
    expect(tower.chargeMs).toBeLessThan(charged + 200);
  });

  it("accorde un objet de la pool à la fin de la charge puis fait disparaître la tour", () => {
    const game = createGame({ seed: 3405, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    standInTower(game, tower);
    stepMs(game, RADIO_TOWER_CHARGE_MS + 50);
    expect(tower.fadeOutMs).toBeGreaterThan(0);
    expect(tower.displayChargeMs).toBe(0);
    expect(RADIO_TOWER_OBJECT_POOL).toContain(CAPACITOR_OBJECT_ID);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);
    expect(game.toasts.some((toast) => toast.text === "Condensateur (+2 dégâts)")).toBe(true);
    expect(game.sfxCues.some((cue) => cue.id === "radioTowerSuccess")).toBe(true);
    drainSfxCues(game);

    const objectsAfter = game.runObjects[CAPACITOR_OBJECT_ID];
    stepMs(game, 500);
    expect(game.radioTowers).toHaveLength(0);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(objectsAfter);
    expect(completeRadioTowerCharge(game)).toBe(false);
  });

  it("n'ajoute aucun spawn extra pendant la charge", () => {
    const game = createGame({ seed: 3406, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    standInTower(game, tower);
    stepMs(game, 2200);
    expect(game.enemies).toHaveLength(0);
    expect(tower.chargeMs).toBeGreaterThan(2000);
  });

  it("interdit tout spawn d'ennemi dans la zone de la tour et sa marge", () => {
    const game = createGame({ seed: 3410, autoSpawn: false });
    isolate(game);
    game.timeMs = 180_000;
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    standOutsideTower(game, tower);
    game.spawnBudget = 40;
    game.specialistBudget = 20;
    const minDist = RADIO_TOWER_CHARGE_RADIUS + RADIO_TOWER_SPAWN_MARGIN;
    for (let i = 0; i < 90; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }
    spawnFormationById(game, "essaim");
    spawnEliteNearPlayer(game, "scrapDrone");
    expect(game.enemies.length).toBeGreaterThan(0);
    for (const enemy of game.enemies) {
      expect(Math.hypot(enemy.x - tower.x, enemy.y - tower.y)).toBeGreaterThanOrEqual(minDist);
      expect(Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y)).toBeGreaterThan(
        game.player.radius + enemy.radius,
      );
    }
  });

  it("reste active pendant la Panne énergétique et l'Anomalie gravitationnelle", () => {
    const game = createGame({ seed: 3407, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    const x = tower.x;
    const y = tower.y;
    expect(startDynamicEvent(game, "energyOutage")).toBe(true);
    standInTower(game, tower);
    stepMs(game, 800);
    expect(tower.chargeMs).toBeGreaterThan(500);

    game.activeEvent = null;
    expect(startDynamicEvent(game, "gravityShift")).toBe(true);
    stepMs(game, 400);
    expect(tower.x).toBe(x);
    expect(tower.y).toBe(y);
    expect(tower.chargeMs).toBeGreaterThan(800);
  });

  it("fait apparaître une tour près du joueur et peut la charger tout de suite", () => {
    const game = createGame({ seed: 3408, autoSpawn: false });
    isolate(game);
    expect(spawnRadioTowerNearPlayer(game)).not.toBeNull();
    expect(game.radioTowers).toHaveLength(1);
    const tower = game.radioTowers[0];
    expect(tower).toBeDefined();
    if (!tower) {
      return;
    }
    const dist = Math.hypot(tower.x - game.player.x, tower.y - game.player.y);
    expect(dist).toBeLessThan(RADIO_TOWER_CHARGE_RADIUS + 180);

    expect(completeRadioTowerCharge(game)).toBe(true);
    expect(tower.fadeOutMs).toBeGreaterThan(0);
    expect(tower.displayChargeMs).toBe(0);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);
    expect(completeRadioTowerCharge(game)).toBe(false);
    expect(countActiveRadioTowers(game)).toBe(0);

    expect(spawnRadioTowerNearPlayer(game)).not.toBeNull();
    expect(spawnRadioTowerNearPlayer(game)).not.toBeNull();
    expect(spawnRadioTowerNearPlayer(game)).not.toBeNull();
    expect(countActiveRadioTowers(game)).toBe(3);
    expect(spawnRadioTowerNearPlayer(game)).toBeNull();
    expect(spawnRadioTower(game)).toBeNull();
  });

  it("empêche de charger une Tour radio à travers un obstacle et remet la charge à 0", () => {
    const game = createGame({ seed: 4015, autoSpawn: false });
    isolate(game);
    const tower = spawnRadioTowerNearPlayer(game);
    expect(tower).not.toBeNull();
    if (!tower) {
      return;
    }
    standInTower(game, tower);
    stepMs(game, 900);
    expect(tower.chargeMs).toBeGreaterThan(500);

    game.obstacles = [
      {
        id: 77,
        kind: "wall",
        x: tower.x + 50,
        y: tower.y,
        halfWidth: 12,
        halfHeight: 80,
      },
    ];
    game.player.x = tower.x + 100;
    game.player.y = tower.y;
    stepMs(game, 200);
    expect(tower.chargeMs).toBe(0);
    expect(tower.charging).toBe(false);
  });
});
