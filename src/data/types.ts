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

export type UpgradeKind = "stat" | "weapon";

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  maxStacks: number;
  kind: UpgradeKind;
  weaponId: string;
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
