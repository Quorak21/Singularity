import type { EnemyDef } from "./types";

export const ENEMIES: Record<string, EnemyDef> = {
  scrapDrone: {
    id: "scrapDrone",
    name: "Chasseur",
    maxHp: 28,
    moveSpeed: 72,
    contactDamage: 10,
    radius: 12,
    xp: 1,
    color: 0xff_4d_6d,
    behavior: "chase",
    shape: "triangle",
  },
  shooter: {
    id: "shooter",
    name: "Tireur",
    maxHp: 42,
    moveSpeed: 64,
    contactDamage: 8,
    radius: 13,
    xp: 2,
    color: 0xff_8a_3d,
    behavior: "kite",
    shape: "diamond",
    ranged: {
      preferredRange: 240,
      rangeSlack: 20,
      fireRange: 340,
      telegraphMs: 400,
      fireCooldownMs: 1600,
      projectileSpeed: 148,
      projectileRadius: 7,
      projectileLifetime: 2.6,
      projectileDamage: 12,
      projectileColor: 0xff_4a_d2,
    },
  },
};

export const DEFAULT_ENEMY_ID = "scrapDrone";
export const SHOOTER_ENEMY_ID = "shooter";
