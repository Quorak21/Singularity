import type { SpawnDirectorDef } from "./types";

export const SPAWN_DIRECTOR: SpawnDirectorDef = {
  budgetPerSecondStart: 1.2,
  budgetPerSecondEnd: 4.1,
  budgetRampMs: 180_000,
  maxBankedBudget: 10,
  startingBudget: 1,
  spawnDistanceMin: 420,
  spawnDistanceMax: 560,
  formationFirstMs: 65_000,
  formationIntervalMs: 68_000,
  formationSpread: 34,
  maxPurchasesPerTick: 8,
  types: [
    {
      enemyId: "scrapDrone",
      budgetCost: 1,
      unlockTimeMs: 0,
      spawnWeight: 5,
    },
    {
      enemyId: "shooter",
      budgetCost: 3,
      unlockTimeMs: 35_000,
      spawnWeight: 2,
      maxAlive: 10,
    },
    {
      enemyId: "sniper",
      budgetCost: 8,
      unlockTimeMs: 58_000,
      spawnWeight: 1,
      maxAlive: 2,
    },
  ],
  formations: [
    {
      id: "hunterSwarm",
      members: [{ enemyId: "scrapDrone", count: 10 }],
    },
    {
      id: "mixedSquad",
      members: [
        { enemyId: "scrapDrone", count: 6 },
        { enemyId: "shooter", count: 2 },
      ],
    },
  ],
};
