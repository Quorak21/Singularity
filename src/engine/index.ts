export { circleHitsSegment, circlesOverlap, circlesSeparate, distPointToSegment } from "./collision";
export {
  addDevScraps,
  canAffordScrapChest,
  currentScrapChestCost,
  findNearestChestInRange,
  isPlayerInChestRange,
  spawnInitialChests,
  tryInteractScrapChest,
} from "./chests";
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
  playerIgnoresDamage,
  playerJammerSlowFactor,
  updateJammerZones,
} from "./jammer";
export {
  addOverclockLevelsToWeapons,
  applyChassisMasteryXp,
  applyMasteryXp,
  chassisAtMasteryCap,
  cloneChassisMasteryMap,
  cloneWeaponMasteryMap,
  grantKillMasteryXp,
  incomingPlayerDamage,
  refreshLiveMasteryBonuses,
  snapshotMasteryBaseline,
  weaponsAtMasteryCap,
} from "./mastery";
export {
  cameraShakeOffset,
  formatExoMasteryPopup,
  formatFxNumber,
  noteEnemyHit,
  notePlayerHit,
  spawnDashRipple,
  spawnDeathShards,
  spawnExoMasteryLevelFx,
  spawnGemAbsorb,
  spawnLevelUpRing,
  spawnChestOpenFx,
  spawnNanorepairFx,
  spawnRunToast,
  spawnScrapAbsorb,
  updateCombatFx,
} from "./fx";
export {
  applyUpgrade,
  createGame,
  isRunEnded,
  isRunFrozen,
  jumpRunTimeToMiniBossNear,
  jumpRunTimeToNearEnd,
  livingMiniBoss,
  miniBossChargeCorridor,
  resolveDashDirection,
  skipRunTime,
  spawnEnemy,
  spawnMiniBoss,
  spawnMiniBossNearPlayer,
  stepGame,
  togglePause,
} from "./simulation";
export { syncProjectileLifetime } from "./weaponRuntime";
export {
  budgetPerSecond,
  countAlive,
  enemySpawnRadius,
  formationHunterCount,
  formationIntervalMs,
  formationShooterCount,
  maybeSpawnMiniBoss,
  spawnElite,
  spawnEliteNearPlayer,
  spawnEnemyNearPlayer,
  spawnFormation,
  spawnFormationById,
  specialistBudgetPerSecond,
  tickSpawnDirector,
} from "./spawn";
export type {
  CameraShakeState,
  ChainBolt,
  ChestState,
  CombatPopup,
  CombatPopupKind,
  CreateGameOptions,
  DashTrailPoint,
  DeathShard,
  FxBurst,
  FxKind,
  GameState,
  JammerZone,
  JammerZonePhase,
  LaserBeam,
  MiniBossPhase,
  MiniBossRuntime,
  OrbitHitCooldown,
  PlayerState,
  ProjectileOwner,
  ProjectileState,
  RunStatus,
  RunToast,
  WeaponRuntime,
} from "./types";
