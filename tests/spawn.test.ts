import { describe, expect, it } from "vitest";
import { ARENA, ENEMIES, RUN_DURATION_MS, SPAWN_DIRECTOR } from "../src/data";
import type { SpawnDirectorDef } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame, togglePause } from "../src/engine/simulation";
import {
  budgetPerSecond,
  countAlive,
  formationHunterCount,
  formationIntervalMs,
  spawnFormation,
  spawnFormationById,
  specialistBudgetPerSecond,
  tickSpawnDirector,
} from "../src/engine/spawn";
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
  }, 20_000);

  it("respecte le plafond simultané maxAlive", () => {
    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      startingBudget: 20,
      maxBankedBudget: 20,
      budgetCurve: [],
      budgetPerSecondStart: 12,
      budgetPerSecondEnd: 12,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "scrapDrone",
          budgetCost: 1,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "mass",
          maxAlive: 2,
        },
        {
          enemyId: "shooter",
          budgetCost: 3,
          unlockTimeMs: 0,
          spawnWeight: 8,
          spawnClass: "mass",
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

  it("plafonne le Tireur à 22 simultanés", () => {
    const shooterType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "shooter");
    expect(shooterType?.maxAlive).toBe(22);

    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      startingBudget: 120,
      maxBankedBudget: 120,
      budgetCurve: [],
      budgetPerSecondStart: 48,
      budgetPerSecondEnd: 48,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "shooter",
          budgetCost: 3,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "mass",
          maxAlive: 22,
        },
      ],
    };

    const game = createGame({ seed: 76, autoSpawn: false });
    survive(game);
    game.spawnBudget = director.startingBudget;
    game.timeMs = 40_000;
    for (let i = 0; i < 80; i += 1) {
      tickSpawnDirector(game, FIXED_DT, director);
    }
    expect(countAlive(game, "shooter")).toBe(22);
    expect(countAlive(game, "shooter")).toBeGreaterThan(10);
  });

  it("déclenche une formation ponctuelle groupée d'un même côté", () => {
    const game = createGame({ seed: 75, autoSpawn: false });
    survive(game);
    game.timeMs = 65_000;
    game.nextFormationMs = 65_000;
    game.spawnBudget = 0;

    tickSpawnDirector(game, FIXED_DT);

    expect(game.formationCount).toBe(1);
    expect(game.nextFormationMs).toBe(game.timeMs + formationIntervalMs(game.timeMs));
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

  it("n'introduit le Sniper qu'après son temps d'entrée", () => {
    const sniperType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "sniper");
    expect(sniperType).toBeDefined();
    if (!sniperType) {
      return;
    }
    expect(sniperType.unlockTimeMs).toBeGreaterThanOrEqual(55_000);
    expect(sniperType.unlockTimeMs).toBeLessThanOrEqual(60_000);

    const before = createGame({ seed: 77, autoSpawn: true });
    let sawSniperBefore = false;
    runFor(before, sniperType.unlockTimeMs - 1500, () => {
      if (before.enemies.some((enemy) => enemy.defId === "sniper")) {
        sawSniperBefore = true;
      }
    });
    expect(sawSniperBefore).toBe(false);

    const after = createGame({ seed: 78, autoSpawn: false });
    survive(after);
    after.timeMs = sniperType.unlockTimeMs;
    after.spawnBudget = SPAWN_DIRECTOR.maxBankedBudget;
    after.specialistBudget = SPAWN_DIRECTOR.maxBankedSpecialistBudget;
    after.nextFormationMs = 999_000;
    const director = {
      ...SPAWN_DIRECTOR,
      startingBudget: SPAWN_DIRECTOR.maxBankedBudget,
      maxBankedBudget: SPAWN_DIRECTOR.maxBankedBudget,
      budgetCurve: [],
      budgetPerSecondStart: 20,
      budgetPerSecondEnd: 20,
      formationFirstMs: 999_000,
      types: SPAWN_DIRECTOR.types.map((entry) =>
        entry.enemyId === "sniper" ? { ...entry, spawnWeight: 40 } : { ...entry, spawnWeight: 0 },
      ),
    };

    let sawSniperAfter = false;
    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(after, FIXED_DT, director);
      if (after.enemies.some((enemy) => enemy.defId === "sniper")) {
        sawSniperAfter = true;
        break;
      }
    }
    expect(sawSniperAfter).toBe(true);
  }, 20_000);

  it("respecte le coût budget lourd du Sniper", () => {
    const sniperType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "sniper");
    expect(sniperType).toBeDefined();
    if (!sniperType) {
      return;
    }
    expect(sniperType.budgetCost).toBeGreaterThanOrEqual(7);
    expect(sniperType.budgetCost).toBeGreaterThan(
      SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "shooter")?.budgetCost ?? 0,
    );

    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      startingBudget: sniperType.budgetCost - 1,
      maxBankedBudget: sniperType.budgetCost - 1,
      budgetCurve: [],
      budgetPerSecondStart: 0,
      budgetPerSecondEnd: 0,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "sniper",
          budgetCost: sniperType.budgetCost,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "specialist",
          maxAlive: 2,
        },
      ],
    };

    const poor = createGame({ seed: 79, autoSpawn: false });
    survive(poor);
    poor.specialistBudget = sniperType.budgetCost - 1;
    poor.timeMs = 1000;
    for (let i = 0; i < 12; i += 1) {
      tickSpawnDirector(poor, FIXED_DT, {
        ...director,
        budgetCurve: [],
        specialistBudgetPerSecondStart: 0,
        specialistBudgetPerSecondEnd: 0,
      });
    }
    expect(countAlive(poor, "sniper")).toBe(0);

    const funded: SpawnDirectorDef = {
      ...director,
      budgetCurve: [],
      startingSpecialistBudget: sniperType.budgetCost,
      maxBankedSpecialistBudget: sniperType.budgetCost,
      specialistBudgetPerSecondStart: 0,
      specialistBudgetPerSecondEnd: 0,
    };
    const rich = createGame({ seed: 80, autoSpawn: false });
    survive(rich);
    rich.specialistBudget = funded.startingSpecialistBudget;
    rich.timeMs = 1000;
    tickSpawnDirector(rich, FIXED_DT, funded);
    expect(countAlive(rich, "sniper")).toBe(1);
    expect(rich.specialistBudget).toBeCloseTo(0);
  });

  it("laisse le Sniper dépasser l'ancien plafond de 2", () => {
    const sniperType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "sniper");
    expect(sniperType?.maxAlive).toBeUndefined();

    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      budgetCurve: [],
      startingSpecialistBudget: 40,
      maxBankedSpecialistBudget: 40,
      specialistBudgetPerSecondStart: 24,
      specialistBudgetPerSecondEnd: 24,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "sniper",
          budgetCost: 8,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "specialist",
        },
      ],
    };

    const game = createGame({ seed: 81, autoSpawn: false });
    survive(game);
    game.specialistBudget = director.startingSpecialistBudget;
    game.timeMs = 1000;

    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(game, FIXED_DT, director);
    }

    expect(countAlive(game, "sniper")).toBeGreaterThan(2);
  });

  it("ne laisse pas le Sniper bloquer le flux de masse autour de 01:30–02:00", () => {
    const game = createGame({ seed: 91, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 105_000;
    game.spawnBudget = 2;
    game.specialistBudget = 2;
    game.pendingSpawnId = "sniper";
    game.nextFormationMs = 999_000;

    const steps = Math.ceil(3000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    const massAlive = countAlive(game, "scrapDrone") + countAlive(game, "shooter");
    expect(massAlive).toBeGreaterThanOrEqual(5);
    expect(massAlive).toBeGreaterThan(countAlive(game, "sniper"));
    expect(countAlive(game, "sniper")).toBeGreaterThanOrEqual(0);
    expect(game.pendingSpawnId === null || game.pendingSpawnId !== "sniper").toBe(true);

    const live = createGame({ seed: 92, autoSpawn: true });
    survive(live);
    live.weapons = [];
    let lowestMass = Infinity;
    const windowSteps = Math.ceil(120_000 / (FIXED_DT * 1000));
    for (let i = 0; i < windowSteps; i += 1) {
      survive(live);
      if (live.status === "levelup") {
        const choice = live.pendingUpgrades[0];
        if (choice) {
          applyUpgrade(live, choice.id);
        }
      }
      stepGame(live, idle(), FIXED_DT);
      if (live.timeMs >= 90_000 && live.timeMs <= 120_000) {
        lowestMass = Math.min(
          lowestMass,
          countAlive(live, "scrapDrone") + countAlive(live, "shooter"),
        );
      }
    }
    expect(lowestMass).toBeGreaterThanOrEqual(12);
  }, 90_000);

  it("n'introduit le Relais qu'après son temps d'entrée", () => {
    const relayType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "relay");
    expect(relayType).toBeDefined();
    if (!relayType) {
      return;
    }
    expect(relayType.unlockTimeMs).toBe(75_000);
    expect(relayType.spawnClass).toBe("specialist");
    expect(relayType.maxAlive).toBeUndefined();
    expect(relayType.budgetCost).toBeGreaterThanOrEqual(8);

    const before = createGame({ seed: 93, autoSpawn: true });
    let sawRelayBefore = false;
    runFor(before, relayType.unlockTimeMs - 1500, () => {
      if (before.enemies.some((enemy) => enemy.defId === "relay")) {
        sawRelayBefore = true;
      }
    });
    expect(sawRelayBefore).toBe(false);

    const after = createGame({ seed: 94, autoSpawn: false });
    survive(after);
    after.timeMs = relayType.unlockTimeMs;
    after.spawnBudget = SPAWN_DIRECTOR.maxBankedBudget;
    after.specialistBudget = SPAWN_DIRECTOR.maxBankedSpecialistBudget;
    after.nextFormationMs = 999_000;
    const director = {
      ...SPAWN_DIRECTOR,
      startingBudget: SPAWN_DIRECTOR.maxBankedBudget,
      maxBankedBudget: SPAWN_DIRECTOR.maxBankedBudget,
      budgetCurve: [],
      budgetPerSecondStart: 20,
      budgetPerSecondEnd: 20,
      formationFirstMs: 999_000,
      types: SPAWN_DIRECTOR.types.map((entry) =>
        entry.enemyId === "relay" ? { ...entry, spawnWeight: 40 } : { ...entry, spawnWeight: 0 },
      ),
    };

    let sawRelayAfter = false;
    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(after, FIXED_DT, director);
      if (after.enemies.some((enemy) => enemy.defId === "relay")) {
        sawRelayAfter = true;
        break;
      }
    }
    expect(sawRelayAfter).toBe(true);
    const spawned = after.enemies.find((enemy) => enemy.defId === "relay");
    expect(spawned).toBeDefined();
    if (!spawned) {
      return;
    }
    const spawnDist = Math.hypot(spawned.x - after.player.x, spawned.y - after.player.y);
    expect(spawnDist).toBeGreaterThanOrEqual(320);
    expect(spawnDist).toBeLessThanOrEqual(460);
  }, 20_000);

  it("fait apparaître plus de 2 Relais sans plafond maxAlive", () => {
    const relayType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "relay");
    expect(relayType?.maxAlive).toBeUndefined();

    const director: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      budgetCurve: [],
      startingSpecialistBudget: 40,
      maxBankedSpecialistBudget: 40,
      specialistBudgetPerSecondStart: 24,
      specialistBudgetPerSecondEnd: 24,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "relay",
          budgetCost: 8,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "specialist",
        },
      ],
    };

    const game = createGame({ seed: 95, autoSpawn: false });
    survive(game);
    game.specialistBudget = director.startingSpecialistBudget;
    game.timeMs = 1000;

    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(game, FIXED_DT, director);
    }

    expect(countAlive(game, "relay")).toBeGreaterThan(2);

    const relays = game.enemies.filter((enemy) => enemy.defId === "relay" && enemy.hp > 0);
    const minSeparation = 96;
    for (let i = 0; i < relays.length; i += 1) {
      const a = relays[i];
      expect(a).toBeDefined();
      if (!a) {
        continue;
      }
      const dist = Math.hypot(a.x - game.player.x, a.y - game.player.y);
      expect(dist).toBeGreaterThanOrEqual(319);
      expect(dist).toBeLessThanOrEqual(461);
      for (let j = i + 1; j < relays.length; j += 1) {
        const b = relays[j];
        if (!b) {
          continue;
        }
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(minSeparation - 0.5);
      }
    }
  });

  it("ne laisse pas le Relais bloquer le flux de masse", () => {
    const game = createGame({ seed: 96, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 105_000;
    game.spawnBudget = 2;
    game.specialistBudget = 2;
    game.pendingSpawnId = "relay";
    game.nextFormationMs = 999_000;

    const steps = Math.ceil(3000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    const massAlive = countAlive(game, "scrapDrone") + countAlive(game, "shooter");
    expect(massAlive).toBeGreaterThanOrEqual(5);
    expect(massAlive).toBeGreaterThan(countAlive(game, "relay"));
    expect(game.pendingSpawnId === null || game.pendingSpawnId !== "relay").toBe(true);
  });

  it("n'introduit le Brouilleur qu'après son temps d'entrée", () => {
    const jammerType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "jammer");
    expect(jammerType).toBeDefined();
    if (!jammerType) {
      return;
    }
    expect(jammerType.unlockTimeMs).toBe(90_000);
    expect(jammerType.spawnClass).toBe("specialist");
    expect(jammerType.maxAlive).toBeUndefined();
    expect(jammerType.budgetCost).toBe(8);
    expect(ENEMIES.jammer?.canBeElite).toBe(false);

    const before = createGame({ seed: 97, autoSpawn: true });
    let sawJammerBefore = false;
    runFor(before, jammerType.unlockTimeMs - 1500, () => {
      if (before.enemies.some((enemy) => enemy.defId === "jammer")) {
        sawJammerBefore = true;
      }
    });
    expect(sawJammerBefore).toBe(false);

    const after = createGame({ seed: 98, autoSpawn: false });
    survive(after);
    after.timeMs = jammerType.unlockTimeMs;
    after.spawnBudget = SPAWN_DIRECTOR.maxBankedBudget;
    after.specialistBudget = SPAWN_DIRECTOR.maxBankedSpecialistBudget;
    after.nextFormationMs = 999_000;
    const director = {
      ...SPAWN_DIRECTOR,
      startingBudget: SPAWN_DIRECTOR.maxBankedBudget,
      maxBankedBudget: SPAWN_DIRECTOR.maxBankedBudget,
      budgetCurve: [],
      budgetPerSecondStart: 20,
      budgetPerSecondEnd: 20,
      formationFirstMs: 999_000,
      types: SPAWN_DIRECTOR.types.map((entry) =>
        entry.enemyId === "jammer" ? { ...entry, spawnWeight: 40 } : { ...entry, spawnWeight: 0 },
      ),
    };

    let sawJammerAfter = false;
    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(after, FIXED_DT, director);
      if (after.enemies.some((enemy) => enemy.defId === "jammer")) {
        sawJammerAfter = true;
        break;
      }
    }
    expect(sawJammerAfter).toBe(true);
  }, 20_000);

  it("respecte le coût budget du Brouilleur sans plafond maxAlive", () => {
    const jammerType = SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "jammer");
    expect(jammerType).toBeDefined();
    if (!jammerType) {
      return;
    }
    expect(jammerType.budgetCost).toBe(8);
    expect(jammerType.maxAlive).toBeUndefined();
    expect(jammerType.unlockTimeMs).toBe(90_000);
    expect(ENEMIES.jammer?.canBeElite).toBe(false);

    const poorDirector: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      budgetCurve: [],
      formationFirstMs: 999_000,
      specialistBudgetPerSecondStart: 0,
      specialistBudgetPerSecondEnd: 0,
      types: [
        {
          enemyId: "jammer",
          budgetCost: 8,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "specialist",
        },
      ],
    };

    const poor = createGame({ seed: 99, autoSpawn: false });
    survive(poor);
    poor.specialistBudget = 7;
    poor.timeMs = 1000;
    for (let i = 0; i < 12; i += 1) {
      tickSpawnDirector(poor, FIXED_DT, poorDirector);
    }
    expect(countAlive(poor, "jammer")).toBe(0);

    const funded: SpawnDirectorDef = {
      ...poorDirector,
      startingSpecialistBudget: 8,
      maxBankedSpecialistBudget: 8,
    };
    const rich = createGame({ seed: 100, autoSpawn: false });
    survive(rich);
    rich.specialistBudget = funded.startingSpecialistBudget;
    rich.timeMs = 1000;
    tickSpawnDirector(rich, FIXED_DT, funded);
    expect(countAlive(rich, "jammer")).toBe(1);
    expect(rich.specialistBudget).toBeCloseTo(0);

    const capDirector: SpawnDirectorDef = {
      ...SPAWN_DIRECTOR,
      budgetCurve: [],
      startingSpecialistBudget: 200,
      maxBankedSpecialistBudget: 200,
      specialistBudgetPerSecondStart: 80,
      specialistBudgetPerSecondEnd: 80,
      formationFirstMs: 999_000,
      types: [
        {
          enemyId: "jammer",
          budgetCost: 8,
          unlockTimeMs: 0,
          spawnWeight: 1,
          spawnClass: "specialist",
        },
      ],
    };
    const stacked = createGame({ seed: 141, autoSpawn: false });
    survive(stacked);
    stacked.specialistBudget = capDirector.startingSpecialistBudget;
    stacked.timeMs = 1000;
    for (let i = 0; i < 80; i += 1) {
      tickSpawnDirector(stacked, FIXED_DT, capDirector);
    }
    expect(countAlive(stacked, "jammer")).toBeGreaterThan(15);
  });

  it("ne laisse pas le Brouilleur bloquer le flux de masse", () => {
    const game = createGame({ seed: 142, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 105_000;
    game.spawnBudget = 2;
    game.specialistBudget = 2;
    game.pendingSpawnId = "jammer";
    game.nextFormationMs = 999_000;

    const steps = Math.ceil(3000 / (FIXED_DT * 1000));
    for (let i = 0; i < steps; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    const massAlive = countAlive(game, "scrapDrone") + countAlive(game, "shooter");
    expect(massAlive).toBeGreaterThanOrEqual(5);
    expect(massAlive).toBeGreaterThan(countAlive(game, "jammer"));
    expect(countAlive(game, "jammer")).toBeGreaterThanOrEqual(0);
    expect(game.pendingSpawnId === null || game.pendingSpawnId !== "jammer").toBe(true);
  });

  it("fait apparaître une formation mixte une fois le Tireur débloqué", () => {
    const game = createGame({ seed: 76, autoSpawn: false });
    survive(game);
    game.timeMs = 40_000;
    const mixed = SPAWN_DIRECTOR.formations.find((formation) => formation.id === "escouade");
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

  it("ne colle pas un spawn mural sur l'exo-squelette", () => {
    const game = createGame({ seed: 143, autoSpawn: false });
    survive(game);
    game.weapons = [];
    const maxX = 1400 - game.player.radius;
    game.player.x = maxX;
    game.player.y = 0;
    game.spawnBudget = 8;
    game.timeMs = 1000;
    game.nextFormationMs = 999_000;

    for (let i = 0; i < 12; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    expect(game.enemies.length).toBeGreaterThan(0);
    for (const enemy of game.enemies) {
      const dist = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
      expect(dist).toBeGreaterThanOrEqual(game.player.radius + enemy.radius + 72);
      expect(Math.abs(enemy.x)).toBeLessThanOrEqual(1400 - enemy.radius + 0.01);
      expect(Math.abs(enemy.y)).toBeLessThanOrEqual(1400 - enemy.radius + 0.01);
    }
  });

  it("achète un Chasseur si le Tireur en attente n'est pas payable", () => {
    const game = createGame({ seed: 144, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 40_000;
    game.spawnBudget = 2;
    game.pendingSpawnId = "shooter";
    game.nextFormationMs = 999_000;

    for (let i = 0; i < 30; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    expect(countAlive(game, "scrapDrone")).toBeGreaterThan(0);
  });
});

function minSafeDistance(game: GameState, enemyRadius: number): number {
  return game.player.radius + enemyRadius + 72;
}

function expectSafeFormationSpawns(game: GameState): void {
  expect(game.enemies.length).toBeGreaterThan(0);
  for (const enemy of game.enemies) {
    expect(Math.abs(enemy.x)).toBeLessThanOrEqual(ARENA.halfWidth - enemy.radius + 0.01);
    expect(Math.abs(enemy.y)).toBeLessThanOrEqual(ARENA.halfHeight - enemy.radius + 0.01);
    const dist = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
    expect(dist).toBeGreaterThanOrEqual(minSafeDistance(game, enemy.radius));
  }
}

function pressAgainstWall(game: GameState): void {
  game.player.x = ARENA.halfWidth - game.player.radius;
  game.player.y = 0;
}

function pressAgainstCorner(game: GameState): void {
  game.player.x = ARENA.halfWidth - game.player.radius;
  game.player.y = ARENA.halfHeight - game.player.radius;
}

describe("formations 20 min", () => {
  it("fait monter les budgets de masse et de spécialistes de 0:00 à 20:00", () => {
    const samples = [0, 300_000, 600_000, 900_000, RUN_DURATION_MS];
    for (let i = 1; i < samples.length; i += 1) {
      const prev = samples[i - 1] ?? 0;
      const next = samples[i] ?? 0;
      expect(budgetPerSecond(next)).toBeGreaterThan(budgetPerSecond(prev));
      expect(specialistBudgetPerSecond(next)).toBeGreaterThan(specialistBudgetPerSecond(prev));
    }
    expect(budgetPerSecond(0)).toBeCloseTo(SPAWN_DIRECTOR.budgetCurve[0]?.massPerSecond ?? 0);
    expect(budgetPerSecond(RUN_DURATION_MS)).toBeCloseTo(
      SPAWN_DIRECTOR.budgetCurve.at(-1)?.massPerSecond ?? 0,
    );
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "shooter")?.unlockTimeMs).toBe(35_000);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "shooter")?.maxAlive).toBe(22);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "sniper")?.unlockTimeMs).toBe(58_000);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "relay")?.unlockTimeMs).toBe(75_000);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "jammer")?.unlockTimeMs).toBe(90_000);
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "sniper")?.maxAlive).toBeUndefined();
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "jammer")?.maxAlive).toBeUndefined();
    expect(SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === "relay")?.maxAlive).toBeUndefined();
  });

  it("n'affame pas le flux de masse à 10:00 si un Tireur trop cher est en attente", () => {
    const game = createGame({ seed: 171, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 600_000;
    game.spawnBudget = 2;
    game.pendingSpawnId = "shooter";
    game.nextFormationMs = 999_000;

    for (let i = 0; i < 40; i += 1) {
      tickSpawnDirector(game, FIXED_DT);
    }

    expect(countAlive(game, "scrapDrone")).toBeGreaterThan(0);
    expect(game.pendingSpawnId === null || game.pendingSpawnId === "shooter").toBe(true);
  });

  it("fait apparaître un Essaim de Chasseurs groupés d'un même côté", () => {
    const game = createGame({ seed: 172, autoSpawn: false });
    survive(game);
    game.timeMs = 70_000;
    const spawned = spawnFormationById(game, "essaim");
    const essaim = SPAWN_DIRECTOR.formations.find((formation) => formation.id === "essaim");
    expect(essaim).toBeDefined();
    if (!essaim) {
      return;
    }
    expect(spawned).toBe(formationHunterCount(essaim, game.timeMs));
    expect(countAlive(game, "scrapDrone")).toBe(spawned);
    expect(countAlive(game, "shooter")).toBe(0);
    expectSafeFormationSpawns(game);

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
    expect(formationHunterCount(essaim, RUN_DURATION_MS)).toBeGreaterThan(
      formationHunterCount(essaim, 0),
    );
  });

  it("fait apparaître un Encerclement de Chasseurs autour de l'exo-squelette", () => {
    const game = createGame({ seed: 173, autoSpawn: false });
    survive(game);
    game.timeMs = 120_000;
    const spawned = spawnFormationById(game, "encerclement");
    const ring = SPAWN_DIRECTOR.formations.find((formation) => formation.id === "encerclement");
    expect(ring).toBeDefined();
    if (!ring) {
      return;
    }
    expect(spawned).toBe(formationHunterCount(ring, game.timeMs));
    expect(countAlive(game, "scrapDrone")).toBe(spawned);
    expectSafeFormationSpawns(game);

    const radius = ring.ringRadius ?? 230;
    for (const enemy of game.enemies) {
      const dist = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
      expect(dist).toBeGreaterThanOrEqual(radius - 8);
      expect(dist).toBeLessThanOrEqual(radius + 44);
    }
  });

  it("fait apparaître une Escouade Chasseurs + Tireurs, puis un spécialiste après 2–3 min", () => {
    const early = createGame({ seed: 174, autoSpawn: false });
    survive(early);
    early.timeMs = 70_000;
    spawnFormationById(early, "escouade");
    expect(countAlive(early, "scrapDrone")).toBe(6);
    expect(countAlive(early, "shooter")).toBe(2);
    expect(countAlive(early, "sniper") + countAlive(early, "relay") + countAlive(early, "jammer")).toBe(0);
    expectSafeFormationSpawns(early);

    const late = createGame({ seed: 175, autoSpawn: false });
    survive(late);
    late.timeMs = 180_000;
    spawnFormationById(late, "escouade");
    expect(countAlive(late, "scrapDrone")).toBeGreaterThanOrEqual(6);
    expect(countAlive(late, "shooter")).toBeGreaterThanOrEqual(2);
    const specialists =
      countAlive(late, "sniper") + countAlive(late, "relay") + countAlive(late, "jammer");
    expect(specialists).toBe(1);
    expectSafeFormationSpawns(late);
  });

  it("laisse une Escouade ajouter un spécialiste même au-delà des anciens plafonds", () => {
    const game = createGame({ seed: 176, autoSpawn: false });
    survive(game);
    game.weapons = [];
    game.timeMs = 180_000;
    spawnEnemyAtCap(game, "sniper", 3);
    spawnEnemyAtCap(game, "jammer", 16);

    spawnFormationById(game, "escouade");

    expect(countAlive(game, "sniper")).toBeGreaterThanOrEqual(3);
    expect(countAlive(game, "jammer")).toBeGreaterThanOrEqual(16);
    const specialists =
      countAlive(game, "sniper") + countAlive(game, "relay") + countAlive(game, "jammer");
    expect(specialists).toBeGreaterThanOrEqual(20);
    expectSafeFormationSpawns(game);
  });

  it("ne spawn aucune formation hors arène ni trop près du joueur contre un mur ou un coin", () => {
    for (const formationId of ["essaim", "encerclement", "escouade"] as const) {
      const wall = createGame({ seed: 177, autoSpawn: false });
      survive(wall);
      wall.weapons = [];
      wall.timeMs = 180_000;
      pressAgainstWall(wall);
      spawnFormationById(wall, formationId);
      expectSafeFormationSpawns(wall);

      const corner = createGame({ seed: 178, autoSpawn: false });
      survive(corner);
      corner.weapons = [];
      corner.timeMs = 180_000;
      pressAgainstCorner(corner);
      spawnFormationById(corner, formationId);
      expectSafeFormationSpawns(corner);
    }
  });

  it("gèle le timer de formation pendant paused et levelup", () => {
    const paused = createGame({ seed: 179, autoSpawn: true });
    survive(paused);
    paused.weapons = [];
    paused.timeMs = 70_000;
    paused.nextFormationMs = 70_000;
    expect(togglePause(paused)).toBe(true);
    const pausedSnapshot = {
      nextFormationMs: paused.nextFormationMs,
      formationCount: paused.formationCount,
      enemies: paused.enemies.length,
      timeMs: paused.timeMs,
    };
    stepGame(paused, { x: 0, y: 0 }, FIXED_DT);
    expect(paused.status).toBe("paused");
    expect(paused.nextFormationMs).toBe(pausedSnapshot.nextFormationMs);
    expect(paused.formationCount).toBe(pausedSnapshot.formationCount);
    expect(paused.enemies.length).toBe(pausedSnapshot.enemies);
    expect(paused.timeMs).toBe(pausedSnapshot.timeMs);

    const leveling = createGame({ seed: 180, autoSpawn: true });
    survive(leveling);
    leveling.weapons = [];
    leveling.timeMs = 70_000;
    leveling.nextFormationMs = 70_000;
    leveling.gems.push({ id: 99, x: 0, y: 0, value: 40, radius: 6 });
    stepGame(leveling, { x: 0, y: 0 }, FIXED_DT);
    expect(leveling.status).toBe("levelup");
    const levelSnapshot = {
      nextFormationMs: leveling.nextFormationMs,
      formationCount: leveling.formationCount,
      enemies: leveling.enemies.length,
      timeMs: leveling.timeMs,
    };
    stepGame(leveling, { x: 0, y: 0 }, FIXED_DT);
    expect(leveling.status).toBe("levelup");
    expect(leveling.nextFormationMs).toBe(levelSnapshot.nextFormationMs);
    expect(leveling.formationCount).toBe(levelSnapshot.formationCount);
    expect(leveling.enemies.length).toBe(levelSnapshot.enemies);
    expect(leveling.timeMs).toBe(levelSnapshot.timeMs);
  });
});

function spawnEnemyAtCap(game: GameState, enemyId: string, count: number): void {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2;
    spawnFormationMemberForCap(game, enemyId, angle);
  }
}

function spawnFormationMemberForCap(game: GameState, enemyId: string, angle: number): void {
  const dist = 480;
  const enemy = spawnEnemy(
    game,
    enemyId,
    game.player.x + Math.cos(angle) * dist,
    game.player.y + Math.sin(angle) * dist,
  );
  expect(enemy.defId).toBe(enemyId);
}
