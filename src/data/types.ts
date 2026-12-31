export type ChassisShape = "circle" | "diamond" | "octagon";

export interface ChassisDef {
  id: string;
  name: string;
  maxHp: number;
  moveSpeed: number;
  dashCooldownMs: number;
  startingWeaponId: string;
  radius: number;
  pickupRadius: number;
  color: number;
  accent: number;
  shape: ChassisShape;
}

export type WeaponKind = "projectile" | "chain" | "orbit";

export interface WeaponDef {
  id: string;
  name: string;
  kind: WeaponKind;
  /** Arme physique (contact, mêlée, jet) : reste active pendant la Panne énergétique. */
  physical: boolean;
  damage: number;
  fireRate: number;
  range: number;
  color: number;
  projectileSpeed: number;
  projectileRadius: number;
  projectileLifetime: number;
  burstIntervalMs: number;
  pierce: number;
  bounceCount: number;
  bounceRange: number;
  chainCount: number;
  chainLifeMs: number;
  droneCount: number;
  orbitRadius: number;
  rotationSpeed: number;
  droneRadius: number;
  hitCooldownMs: number;
  knockback: number;
}

export type EnemyBehavior =
  | "chase"
  | "kite"
  | "snipe"
  | "support"
  | "jam"
  | "flee"
  | "demon"
  | "miniboss"
  | "boss";

export type EnemyShape =
  | "triangle"
  | "diamond"
  | "chevron"
  | "hexagon"
  | "octagon"
  | "crusher"
  | "omega"
  | "demon";

export interface EnemyRangedDef {
  preferredRange: number;
  rangeSlack: number;
  fireRange: number;
  telegraphMs: number;
  fireCooldownMs: number;
  projectileSpeed: number;
  projectileRadius: number;
  projectileLifetime: number;
  projectileDamage: number;
  projectileColor: number;
}

export interface EnemyLaserDef {
  preferredRange: number;
  rangeSlack: number;
  fireRange: number;
  telegraphMs: number;
  lockMs: number;
  fireCooldownMs: number;
  beamLifeMs: number;
  beamWidth: number;
  beamLength: number;
  beamDamage: number;
  beamColor: number;
  aimColor: number;
}

export interface EnemySupportDef {
  auraRadius: number;
  damageTakenFactor: number;
  moveSpeedFactor: number;
  spawnDistanceMin: number;
  spawnDistanceMax: number;
  minRelaySeparation: number;
}

export interface EnemyZoneDef {
  preferredRange: number;
  rangeSlack: number;
  dropRange: number;
  dropCooldownMs: number;
  telegraphMs: number;
  durationMs: number;
  radius: number;
  tickDamage: number;
  tickIntervalMs: number;
  slowFactor: number;
  color: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  radius: number;
  xp: number;
  color: number;
  behavior: EnemyBehavior;
  shape: EnemyShape;
  canBeElite: boolean;
  ranged?: EnemyRangedDef;
  laser?: EnemyLaserDef;
  support?: EnemySupportDef;
  zone?: EnemyZoneDef;
}

export type SpawnClass = "mass" | "specialist";

export interface SpawnTypeDef {
  enemyId: string;
  budgetCost: number;
  unlockTimeMs: number;
  spawnWeight: number;
  spawnClass: SpawnClass;
  maxAlive?: number;
}

export type FormationKind = "cluster" | "ring" | "squad";

export interface FormationScalePoint {
  timeMs: number;
  hunterCount: number;
  shooterCount: number;
}

export interface FormationDef {
  id: string;
  name: string;
  kind: FormationKind;
  unlockTimeMs: number;
  specialistUnlockTimeMs?: number;
  ringRadius?: number;
  scale: Array<FormationScalePoint>;
}

export interface SpawnBudgetPoint {
  timeMs: number;
  massPerSecond: number;
  specialistPerSecond: number;
}

export interface SpawnDirectorDef {
  budgetPerSecondStart: number;
  budgetPerSecondEnd: number;
  budgetRampMs: number;
  budgetCurve: Array<SpawnBudgetPoint>;
  maxBankedBudget: number;
  startingBudget: number;
  specialistBudgetPerSecondStart: number;
  specialistBudgetPerSecondEnd: number;
  maxBankedSpecialistBudget: number;
  startingSpecialistBudget: number;
  spawnDistanceMin: number;
  spawnDistanceMax: number;
  formationFirstMs: number;
  formationIntervalMs: number;
  formationIntervalEndMs: number;
  formationSpread: number;
  maxPurchasesPerTick: number;
  types: Array<SpawnTypeDef>;
  formations: Array<FormationDef>;
}

export type BuildPieceKind = "weapon" | "module";

export type UpgradeStatId =
  | "damage"
  | "fireRate"
  | "burst"
  | "pierce"
  | "range"
  | "projectileSpeed"
  | "bounceCount"
  | "bounceRange"
  | "chainCount"
  | "orbitRadius"
  | "rotationSpeed"
  | "droneCount"
  | "droneSize";

export type UpgradeValueMode = "percent" | "flat";

export interface UpgradeStatDef {
  id: UpgradeStatId;
  label: string;
  mode: UpgradeValueMode;
}

export interface RarityUpgradeOption {
  stat: UpgradeStatId;
  amount: number;
  mode: UpgradeValueMode;
}

export interface PieceUpgradePool {
  pieceKind: BuildPieceKind;
  pieceId: string;
  byRarity: Record<RarityId, Array<RarityUpgradeOption>>;
}

export type RarityId = "ordinary" | "common" | "rare" | "epic" | "legendary";

export interface RarityDef {
  id: RarityId;
  name: string;
  colorName: string;
  weight: number;
  bonusCount: 1 | 2 | 3;
}

export type LevelUpChoiceKind = "weapon" | "weapon-upgrade" | "module" | "module-upgrade";

export interface UpgradeEffect {
  stat: UpgradeStatId;
  amount: number;
  mode: UpgradeValueMode;
}

export interface LevelUpChoice {
  id: string;
  kind: LevelUpChoiceKind;
  name: string;
  description: string;
  pieceKind: BuildPieceKind;
  pieceId: string;
  rarity: RarityId | "none";
  fromLevel: number;
  toLevel: number;
  effects: Array<UpgradeEffect>;
}

export interface ArenaDef {
  background: number;
  gridMinor: number;
  gridMajor: number;
  gridSize: number;
  majorEvery: number;
  halfWidth: number;
  halfHeight: number;
}

export type ObstacleKind = "block" | "pillar" | "wall";

export interface ObstacleSlotDef {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
  jitter: number;
}

export interface DashDef {
  durationMs: number;
  cooldownMs: number;
  speed: number;
  defaultDirX: number;
  defaultDirY: number;
  trailCount: number;
  trailLifeMs: number;
}
