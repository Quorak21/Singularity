import { BIG_BOSS_DEF, BIG_BOSS_ENEMY_ID } from "./boss";
import { ELITE_RADIUS_MULTIPLIER } from "./elites";
import { MINI_BOSS_DEF, MINI_BOSS_ENEMY_ID } from "./miniboss";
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
    canBeElite: true,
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
    canBeElite: true,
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
  sniper: {
    id: "sniper",
    name: "Sniper",
    maxHp: 64,
    moveSpeed: 54,
    contactDamage: 7,
    radius: 14,
    xp: 4,
    color: 0x3d_e0_ff,
    behavior: "snipe",
    shape: "chevron",
    canBeElite: false,
    laser: {
      preferredRange: 370,
      rangeSlack: 22,
      fireRange: 500,
      telegraphMs: 1000,
      lockMs: 330,
      fireCooldownMs: 2100,
      beamLifeMs: 140,
      beamWidth: 7,
      beamLength: 980,
      beamDamage: 20,
      beamColor: 0xff_f4_f6,
      aimColor: 0xff_2a_4a,
    },
  },
  relay: {
    id: "relay",
    name: "Relais",
    maxHp: 70,
    moveSpeed: 0,
    contactDamage: 8,
    radius: 15,
    xp: 5,
    color: 0xf0_c1_4a,
    behavior: "support",
    shape: "hexagon",
    canBeElite: false,
    support: {
      auraRadius: 170,
      damageTakenFactor: 0.75,
      moveSpeedFactor: 1.15,
      spawnDistanceMin: 320,
      spawnDistanceMax: 460,
      minRelaySeparation: 96,
    },
  },
  jammer: {
    id: "jammer",
    name: "Brouilleur",
    maxHp: 58,
    moveSpeed: 58,
    contactDamage: 8,
    radius: 14,
    xp: 5,
    color: 0xb6_ff_3d,
    behavior: "jam",
    shape: "octagon",
    canBeElite: false,
    zone: {
      preferredRange: 220,
      rangeSlack: 20,
      dropRange: 280,
      dropCooldownMs: 4500,
      telegraphMs: 600,
      durationMs: 5000,
      radius: 65,
      tickDamage: 8,
      tickIntervalMs: 500,
      slowFactor: 0.75,
      color: 0xb6_ff_3d,
    },
  },
  [MINI_BOSS_ENEMY_ID]: MINI_BOSS_DEF,
  [BIG_BOSS_ENEMY_ID]: BIG_BOSS_DEF,
};

export const SCRAP_DRONE_ENEMY_ID = "scrapDrone";
export const SHOOTER_ENEMY_ID = "shooter";
export const SNIPER_ENEMY_ID = "sniper";
export const RELAY_ENEMY_ID = "relay";
export const JAMMER_ENEMY_ID = "jammer";
export const MAX_JAMMER_ZONES = 48;

export const MAX_ENEMY_RADIUS = Math.max(
  ...Object.values(ENEMIES).map((enemy) =>
    enemy.canBeElite ? enemy.radius * ELITE_RADIUS_MULTIPLIER : enemy.radius,
  ),
);
