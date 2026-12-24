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

export type WeaponKind = "projectile" | "chain";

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
  chainLifeMs: number;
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
  | "bounceCount"
  | "bounceRange";

export type UpgradeValueMode = "percent" | "flat";

export interface UpgradeStatDef {
  id: UpgradeStatId;
  label: string;
  mode: UpgradeValueMode;
  baseAmount: number;
}

export interface PieceUpgradePool {
  pieceKind: BuildPieceKind;
  pieceId: string;
  coreStats: Array<UpgradeStatId>;
  extraStats: Array<UpgradeStatId>;
}

export type RarityId = "common" | "uncommon" | "rare" | "epic" | "legendary";

export interface RarityDef {
  id: RarityId;
  name: string;
  colorName: string;
  weight: number;
  power: number;
  bonusCount: 1 | 2;
  allowExtraStats: boolean;
  flatBonus: number;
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
