export { circleHitsSegment, circlesOverlap, circlesSeparate, distPointToSegment } from "./collision";
export { createKeyboardController } from "./input";
export type { KeyboardController, MoveInput } from "./input";
export { createGameLoop, FIXED_DT, MAX_FRAME_DT } from "./loop";
export { applyRunXp } from "./xp";
export type { XpApplyResult } from "./xp";
export { orbitDroneAngle, orbitDronePosition } from "./orbit";
export {
  enemyDamageTaken,
  enemyMoveSpeed,
  isSupportBuffed,
  refreshSupportAuras,
} from "./support";
export {
  applyJammerZoneDamage,
  dropJammerZone,
  playerInActiveJammerZone,
  playerJammerSlowFactor,
  updateJammerZones,
} from "./jammer";
export { applyUpgrade, createGame, resolveDashDirection, spawnEnemy, stepGame } from "./simulation";
export {
  budgetPerSecond,
  countAlive,
  spawnEnemyNearPlayer,
  spawnFormation,
  specialistBudgetPerSecond,
  tickSpawnDirector,
} from "./spawn";
export type {
  ChainBolt,
  CreateGameOptions,
  DashTrailPoint,
  GameState,
  JammerZone,
  JammerZonePhase,
  LaserBeam,
  OrbitHitCooldown,
  PlayerState,
  ProjectileOwner,
  ProjectileState,
  RunStatus,
  WeaponRuntime,
} from "./types";
