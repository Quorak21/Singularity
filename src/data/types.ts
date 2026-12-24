export interface ChassisDef {
  id: string;
  name: string;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  pickupRadius: number;
  color: number;
  accent: number;
}

export type WeaponKind = "projectile" | "chain" | "orbit";

export interface WeaponDef {
  id: string;
  name: string;
  kind: WeaponKind;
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

export interface EnemyDef {
  id: string;
  name: string;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  radius: number;
  xp: number;
  color: number;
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

export interface DashDef {
  durationMs: number;
  cooldownMs: number;
  speed: number;
  defaultDirX: number;
  defaultDirY: number;
  trailCount: number;
  trailLifeMs: number;
}
