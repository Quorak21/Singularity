import { RUN_DURATION_MS } from "./run";
import type { SpawnDirectorDef } from "./types";

/** Part des spawns de masse placés dans le cône devant la marche du joueur. */
export const FORWARD_SPAWN_CHANCE = 0.38;
/** Demi-angle du cône avant, en radians (~32°). */
export const FORWARD_SPAWN_CONE_HALF_ANGLE = 0.55;
/** Variance déterministe de vitesse des Chasseurs au spawn. */
export const HUNTER_SPEED_VARIANCE = 0.08;

export const SPAWN_DIRECTOR: SpawnDirectorDef = {
  budgetPerSecondStart: 1.2,
  budgetPerSecondEnd: 7.4,
  budgetRampMs: RUN_DURATION_MS,
  budgetCurve: [
    { timeMs: 0, massPerSecond: 1.2, specialistPerSecond: 0.25 },
    { timeMs: 180_000, massPerSecond: 4.1, specialistPerSecond: 0.45 },
    { timeMs: 300_000, massPerSecond: 4.8, specialistPerSecond: 0.52 },
    { timeMs: 600_000, massPerSecond: 5.8, specialistPerSecond: 0.62 },
    { timeMs: 900_000, massPerSecond: 6.6, specialistPerSecond: 0.72 },
    { timeMs: RUN_DURATION_MS, massPerSecond: 7.4, specialistPerSecond: 0.82 },
  ],
  maxBankedBudget: 10,
  startingBudget: 1,
  specialistBudgetPerSecondStart: 0.25,
  specialistBudgetPerSecondEnd: 0.82,
  maxBankedSpecialistBudget: 10,
  startingSpecialistBudget: 0,
  spawnDistanceMin: 420,
  spawnDistanceMax: 560,
  formationFirstMs: 65_000,
  formationIntervalMs: 68_000,
  formationIntervalEndMs: 46_000,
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
    },
  ],
  formations: [
    {
      id: "essaim",
      name: "Essaim",
      kind: "cluster",
      unlockTimeMs: 65_000,
      scale: [
        { timeMs: 0, hunterCount: 10, shooterCount: 0 },
        { timeMs: 300_000, hunterCount: 12, shooterCount: 0 },
        { timeMs: 600_000, hunterCount: 16, shooterCount: 0 },
        { timeMs: 900_000, hunterCount: 20, shooterCount: 0 },
        { timeMs: RUN_DURATION_MS, hunterCount: 24, shooterCount: 0 },
      ],
    },
    {
      id: "encerclement",
      name: "Encerclement",
      kind: "ring",
      unlockTimeMs: 110_000,
      ringRadius: 230,
      scale: [
        { timeMs: 0, hunterCount: 8, shooterCount: 0 },
        { timeMs: 300_000, hunterCount: 10, shooterCount: 0 },
        { timeMs: 600_000, hunterCount: 12, shooterCount: 0 },
        { timeMs: 900_000, hunterCount: 14, shooterCount: 0 },
        { timeMs: RUN_DURATION_MS, hunterCount: 16, shooterCount: 0 },
      ],
    },
    {
      id: "escouade",
      name: "Escouade",
      kind: "squad",
      unlockTimeMs: 65_000,
      specialistUnlockTimeMs: 150_000,
      scale: [
        { timeMs: 0, hunterCount: 6, shooterCount: 2 },
        { timeMs: 300_000, hunterCount: 7, shooterCount: 3 },
        { timeMs: 600_000, hunterCount: 8, shooterCount: 3 },
        { timeMs: 900_000, hunterCount: 10, shooterCount: 4 },
        { timeMs: RUN_DURATION_MS, hunterCount: 12, shooterCount: 4 },
      ],
    },
  ],
};
