import type { SpawnDirectorDef } from "./types";

export const SPAWN_DIRECTOR: SpawnDirectorDef = {
  budgetPerSecondStart: 1.2,
  budgetPerSecondEnd: 4.1,
  budgetRampMs: 180_000,
  maxBankedBudget: 10,
  startingBudget: 1,
  specialistBudgetPerSecondStart: 0.25,
  specialistBudgetPerSecondEnd: 0.45,
  maxBankedSpecialistBudget: 10,
  startingSpecialistBudget: 0,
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
      spawnClass: "mass",
    },
    {
      enemyId: "shooter",
      budgetCost: 3,
      unlockTimeMs: 35_000,
      spawnWeight: 2,
      spawnClass: "mass",
      maxAlive: 10,
    },
    {
      enemyId: "sniper",
      budgetCost: 8,
      unlockTimeMs: 58_000,
      spawnWeight: 1,
      spawnClass: "specialist",
      maxAlive: 2,
    },
    {
      enemyId: "relay",
      budgetCost: 8,
      unlockTimeMs: 75_000,
      spawnWeight: 1,
      spawnClass: "specialist",
    },
    {
      enemyId: "jammer",
      budgetCost: 8,
      unlockTimeMs: 90_000,
      spawnWeight: 1,
      spawnClass: "specialist",
      maxAlive: 15,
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
