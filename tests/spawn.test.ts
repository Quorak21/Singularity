import { describe, expect, it } from "vitest";
import { SPAWN_DIRECTOR } from "../src/data";
import type { SpawnDirectorDef } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, stepGame } from "../src/engine/simulation";
import { countAlive, spawnFormation, tickSpawnDirector } from "../src/engine/spawn";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function runFor(game: GameState, durationMs: number, onStep?: () => void): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    survive(game);
    if (game.status === "levelup") {
      const choice = game.pendingUpgrades[0];
      if (choice) {
        applyUpgrade(game, choice.id);
      }
    }
    stepGame(game, idle(), FIXED_DT);
    onStep?.();
  }
}

describe("directeur de spawn hybride", () => {
  it("accumule un budget et achète des ennemis", () => {
    const game = createGame({ seed: 71, autoSpawn: true });
    survive(game);
    expect(game.enemies).toHaveLength(0);

    runFor(game, 2500);

    expect(game.enemies.length).toBeGreaterThan(0);
    expect(game.enemies.every((enemy) => enemy.defId === "scrapDrone")).toBe(true);
    expect(game.spawnBudget).toBeLessThanOrEqual(SPAWN_DIRECTOR.maxBankedBudget);
    expect(game.spawnBudget).toBeGreaterThanOrEqual(0);
  });

  it("n'introduit le Tireur qu'après son temps d'entrée", () => {
    const before = createGame({ seed: 72, autoSpawn: true });
    let sawShooterBefore = false;
    runFor(before, 30_000, () => {
      if (before.enemies.some((enemy) => enemy.defId === "shooter")) {
        sawShooterBefore = true;
      }
    });
    expect(sawShooterBefore).toBe(false);
    expect(before.enemies.some((enemy) => enemy.defId === "scrapDrone")).toBe(true);

    const after = createGame({ seed: 73, autoSpawn: true });
    let sawShooterAfter = false;
    runFor(after, 55_000, () => {
      if (after.enemies.some((enemy) => enemy.defId === "shooter")) {
        sawShooterAfter = true;
      }
    });
    expect(sawShooterAfter).toBe(true);
  });

  it("respecte le plafond simultané maxAlive", () => {
    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      startingBudget: 20,
      maxBankedBudget: 20,
      budgetPerSecondStart: 12,
      budgetPerSecondEnd: 12,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "scrapDrone",
          budgetCost: 1,
          unlockTimeMs: 0,
          spawnWeight: 1,
          maxAlive: 2,
        },
        {
          enemyId: "shooter",
          budgetCost: 3,
          unlockTimeMs: 0,
          spawnWeight: 8,
          maxAlive: 1,
        },
      ],
    };

    const game = createGame({ seed: 74, autoSpawn: false });
    survive(game);
    game.spawnBudget = director.startingBudget;
    game.timeMs = 1000;

    for (let i = 0; i < 30; i += 1) {
      tickSpawnDirector(game, FIXED_DT, director);
    }

    expect(countAlive(game, "scrapDrone")).toBeLessThanOrEqual(2);
    expect(countAlive(game, "shooter")).toBeLessThanOrEqual(1);
    expect(countAlive(game, "scrapDrone") + countAlive(game, "shooter")).toBeGreaterThan(0);
  });

  it("déclenche une formation ponctuelle groupée d'un même côté", () => {
    const game = createGame({ seed: 75, autoSpawn: false });
    survive(game);
    game.timeMs = 1200;
    game.nextFormationMs = 1200;
    game.spawnBudget = 0;

    tickSpawnDirector(game, FIXED_DT);

    expect(game.formationCount).toBe(1);
    expect(game.nextFormationMs).toBe(game.timeMs + SPAWN_DIRECTOR.formationIntervalMs);
    expect(game.enemies.length).toBeGreaterThanOrEqual(8);

    const origin = game.enemies[0];
    expect(origin).toBeDefined();
    if (!origin) {
      return;
    }
    for (const enemy of game.enemies) {
      expect(Math.hypot(enemy.x - origin.x, enemy.y - origin.y)).toBeLessThanOrEqual(
        SPAWN_DIRECTOR.formationSpread * 2 + 4,
      );
    }
  });

  it("fait apparaître une formation mixte une fois le Tireur débloqué", () => {
    const game = createGame({ seed: 76, autoSpawn: false });
    survive(game);
    game.timeMs = 40_000;
    const mixed = SPAWN_DIRECTOR.formations.find((formation) => formation.id === "mixedSquad");
    expect(mixed).toBeDefined();
    if (!mixed) {
      return;
    }

    const spawned = spawnFormation(game, mixed);
    expect(spawned).toBe(8);
    expect(countAlive(game, "scrapDrone")).toBe(6);
    expect(countAlive(game, "shooter")).toBe(2);

    const origin = game.enemies[0];
    expect(origin).toBeDefined();
    if (!origin) {
      return;
    }
    for (const enemy of game.enemies) {
      expect(Math.hypot(enemy.x - origin.x, enemy.y - origin.y)).toBeLessThanOrEqual(
        SPAWN_DIRECTOR.formationSpread * 2 + 4,
      );
    }
  });
});
