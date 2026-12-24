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

export interface WeaponDef {
  id: string;
  name: string;
  damage: number;
  fireRate: number;
  projectileSpeed: number;
  projectileRadius: number;
  projectileLifetime: number;
  range: number;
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
}

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  maxStacks: number;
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
