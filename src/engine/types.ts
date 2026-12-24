import type { UpgradeDef } from "../data/types";
import type { Rng } from "./rng";

export type RunStatus = "playing" | "levelup" | "gameover";

export interface DashTrailPoint {
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface PlayerState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  radius: number;
  pickupRadius: number;
  invulnMs: number;
  hitFlashMs: number;
  facingX: number;
  facingY: number;
  lastMoveX: number;
  lastMoveY: number;
  dashing: boolean;
  dashMs: number;
  dashDirX: number;
  dashDirY: number;
  dashCooldownMs: number;
  dashCooldownMaxMs: number;
  dashTrail: Array<DashTrailPoint>;
}

export interface WeaponRuntime {
  id: string;
  damage: number;
  fireRate: number;
  cooldownMs: number;
  projectileSpeed: number;
  projectileRadius: number;
  projectileLifetime: number;
  range: number;
  extraProjectiles: number;
}

export interface EnemyState {
  id: number;
  defId: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  radius: number;
  xp: number;
  hitFlashMs: number;
}

export interface ProjectileState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  lifeMs: number;
}

export interface GemState {
  id: number;
  x: number;
  y: number;
  value: number;
  radius: number;
}

export interface NanorepairState {
  id: number;
  x: number;
  y: number;
  heal: number;
  radius: number;
}

export interface FxBurst {
  id: number;
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
  kind: "hit" | "death" | "pickup";
  radius: number;
}

export interface GameState {
  status: RunStatus;
  timeMs: number;
  kills: number;
  level: number;
  xp: number;
  xpToNext: number;
  pendingLevelUps: number;
  pendingUpgrades: Array<UpgradeDef>;
  upgradeStacks: Record<string, number>;
  player: PlayerState;
  weapon: WeaponRuntime;
  enemies: Array<EnemyState>;
  projectiles: Array<ProjectileState>;
  gems: Array<GemState>;
  nanorepairs: Array<NanorepairState>;
  fx: Array<FxBurst>;
  spawnCooldownMs: number;
  nextId: number;
  autoSpawn: boolean;
  rng: Rng;
}

export interface CreateGameOptions {
  seed?: number;
  chassisId?: string;
  weaponId?: string;
  autoSpawn?: boolean;
}
