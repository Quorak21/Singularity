import type { WeaponDef } from "./types";

export const MAX_EQUIPPED_WEAPONS = 2;

const NO_ORBIT = {
  droneCount: 0,
  orbitRadius: 0,
  rotationSpeed: 0,
  droneRadius: 0,
  hitCooldownMs: 0,
  knockback: 0,
} as const;

export const WEAPONS: Record<string, WeaponDef> = {
  pulse: {
    id: "pulse",
    name: "Impulsion",
    kind: "projectile",
    damage: 16,
    fireRate: 1.3,
    range: 540,
    color: 0xff_c1_4a,
    projectileSpeed: 460,
    projectileRadius: 4,
    projectileLifetime: 1.15,
    burstIntervalMs: 60,
    pierce: 0,
    bounceCount: 0,
    bounceRange: 0,
    chainCount: 0,
    chainLifeMs: 0,
    ...NO_ORBIT,
  },
  teslaArc: {
    id: "teslaArc",
    name: "Arc Tesla",
    kind: "chain",
    damage: 11,
    fireRate: 0.95,
    range: 270,
    color: 0x6a_f0_ff,
    projectileSpeed: 0,
    projectileRadius: 0,
    projectileLifetime: 0,
    burstIntervalMs: 0,
    pierce: 0,
    bounceCount: 2,
    bounceRange: 168,
    chainCount: 1,
    chainLifeMs: 150,
    ...NO_ORBIT,
  },
  orbitalDrones: {
    id: "orbitalDrones",
    name: "Drones Orbitaux",
    kind: "orbit",
    damage: 16,
    fireRate: 0,
    range: 70,
    color: 0xd4_6b_ff,
    projectileSpeed: 0,
    projectileRadius: 0,
    projectileLifetime: 0,
    burstIntervalMs: 0,
    pierce: 0,
    bounceCount: 0,
    bounceRange: 0,
    chainCount: 0,
    chainLifeMs: 0,
    droneCount: 2,
    orbitRadius: 70,
    rotationSpeed: 3.4,
    droneRadius: 13,
    hitCooldownMs: 140,
    knockback: 11,
  },
};

export const DEFAULT_WEAPON_ID = "pulse";
export const SECOND_WEAPON_ID = "teslaArc";
export const THIRD_WEAPON_ID = "orbitalDrones";
export const WEAPON_SELECT_ORDER = ["pulse", "teslaArc", "orbitalDrones"] as const;
