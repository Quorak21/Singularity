import { ARENA } from "./arena";
import type { EnemyDef } from "./types";

export const BIG_BOSS_ENEMY_ID = "noyauOmega";
export const BIG_BOSS_NAME = "Noyau Oméga";

export const BIG_BOSS_RADIUS = 56;
export const BIG_BOSS_MAX_HP = 4200;
export const BIG_BOSS_MOVE_SPEED = 26;
export const BIG_BOSS_CONTACT_DAMAGE = 24;
export const BIG_BOSS_XP = 96;
export const BIG_BOSS_MASTERY_XP = 240;
export const BIG_BOSS_COLOR = 0x6a_2a_8a;
export const BIG_BOSS_CORE_COLOR = 0x1a_0c_22;
export const BIG_BOSS_ACCENT_COLOR = 0xff_c1_4a;
export const BIG_BOSS_PHASE2_COLOR = 0xc4_4a_6a;
export const BIG_BOSS_PHASE2_ACCENT = 0xff_8a_d4;
export const BIG_BOSS_KNOCKBACK_FACTOR = 0;
export const BIG_BOSS_PHASE2_HP_RATIO = 0.5;
export const BIG_BOSS_PHASE2_TEMPO = 1.25;

export const BIG_BOSS_CHASE_MS = 1600;
export const BIG_BOSS_RECOVER_MS = 420;

export const BIG_BOSS_LASER_LENGTH = 520;
export const BIG_BOSS_LASER_WIDTH = 11;
export const BIG_BOSS_LASER_TELEGRAPH_MS = 900;
export const BIG_BOSS_LASER_SPIN_MS = 2500;
export const BIG_BOSS_LASER_SPIN_RAD = Math.PI / 2;
export const BIG_BOSS_LASER_DAMAGE = 16;
export const BIG_BOSS_LASER_HIT_COOLDOWN_MS = 420;
export const BIG_BOSS_LASER_TELEGRAPH_COLOR = 0xff_8a_d4;
export const BIG_BOSS_LASER_ACTIVE_COLOR = 0xff_e7_8a;

export const BIG_BOSS_SPIRAL_MS = 2000;
export const BIG_BOSS_SPIRAL_INTERVAL_MS = 100;
export const BIG_BOSS_SPIRAL_ANGLE_STEP = 0.38;
export const BIG_BOSS_PROJECTILE_SPEED = 88;
export const BIG_BOSS_PROJECTILE_RADIUS = 8;
export const BIG_BOSS_PROJECTILE_DAMAGE = 13;
export const BIG_BOSS_PROJECTILE_COLOR = 0xff_6a_c8;
export const BIG_BOSS_PROJECTILE_ARENA_PAD = 80;

export const BIG_BOSS_ORBITAL_COUNT = 3;
export const BIG_BOSS_ORBITAL_COUNT_PHASE2 = 4;
export const BIG_BOSS_ORBITAL_RADIUS = 74;
export const BIG_BOSS_ORBITAL_TELEGRAPH_MS = 1000;
export const BIG_BOSS_ORBITAL_BLAST_MS = 220;
export const BIG_BOSS_ORBITAL_DAMAGE = 22;
export const BIG_BOSS_ORBITAL_SPREAD = 118;
export const BIG_BOSS_ORBITAL_COLOR = 0xff_b0_4a;
export const BIG_BOSS_ORBITAL_BLAST_COLOR = 0xff_d2_8a;

export const BIG_BOSS_SCRAP_PACKETS = 6;
export const BIG_BOSS_SCRAPS_PER_PACKET = 10;
export const BIG_BOSS_TOAST = "Noyau Oméga détruit";
export const BIG_BOSS_TOAST_LIFE_MS = 1600;

export const BIG_BOSS_HP_BAR_FILL = 0xff_6a_c8;
export const BIG_BOSS_HP_BAR_BACK = 0x1a_10_18;
export const BIG_BOSS_OFFSCREEN_COLOR = 0xff_8a_d4;

/** Diagonale complète de l'arène, pads de sortie inclus. */
export function bigBossArenaTravelPx(): number {
  const spanX = ARENA.halfWidth * 2 + BIG_BOSS_PROJECTILE_ARENA_PAD * 2;
  const spanY = ARENA.halfHeight * 2 + BIG_BOSS_PROJECTILE_ARENA_PAD * 2;
  return Math.hypot(spanX, spanY);
}

/** Durée de vie assez longue pour traverser l'arène ; la sortie de map nettoie ensuite. */
export const BIG_BOSS_PROJECTILE_LIFETIME =
  bigBossArenaTravelPx() / BIG_BOSS_PROJECTILE_SPEED + 2;

export const BIG_BOSS_DEF: EnemyDef = {
  id: BIG_BOSS_ENEMY_ID,
  name: BIG_BOSS_NAME,
  maxHp: BIG_BOSS_MAX_HP,
  moveSpeed: BIG_BOSS_MOVE_SPEED,
  contactDamage: BIG_BOSS_CONTACT_DAMAGE,
  radius: BIG_BOSS_RADIUS,
  xp: BIG_BOSS_XP,
  color: BIG_BOSS_COLOR,
  behavior: "boss",
  shape: "omega",
  canBeElite: false,
};

export function isBigBossId(enemyId: string): boolean {
  return enemyId === BIG_BOSS_ENEMY_ID;
}

export function bigBossPhase2(hp: number, maxHp: number): boolean {
  if (maxHp <= 0) {
    return false;
  }
  return hp / maxHp < BIG_BOSS_PHASE2_HP_RATIO;
}

export function bigBossTempo(hp: number, maxHp: number): number {
  return bigBossPhase2(hp, maxHp) ? BIG_BOSS_PHASE2_TEMPO : 1;
}

export function bigBossOrbitalCount(hp: number, maxHp: number): number {
  return bigBossPhase2(hp, maxHp) ? BIG_BOSS_ORBITAL_COUNT_PHASE2 : BIG_BOSS_ORBITAL_COUNT;
}
