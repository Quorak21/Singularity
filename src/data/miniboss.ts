import { ARENA } from "./arena";
import type { EnemyDef } from "./types";

export const MINI_BOSS_ENEMY_ID = "broyeur";
export const MINI_BOSS_NAME = "Broyeur";

export const MINI_BOSS_RADIUS = 40;
export const MINI_BOSS_MAX_HP = 1680;
export const MINI_BOSS_MOVE_SPEED = 52;
export const MINI_BOSS_CONTACT_DAMAGE = 20;
export const MINI_BOSS_XP = 48;
export const MINI_BOSS_MASTERY_XP = 120;
export const MINI_BOSS_COLOR = 0xc4_4a_32;
export const MINI_BOSS_CORE_COLOR = 0x2a_10_0c;
export const MINI_BOSS_ACCENT_COLOR = 0xff_c1_4a;
export const MINI_BOSS_KNOCKBACK_FACTOR = 0;

export const MINI_BOSS_CHARGE_LENGTH = 420;
export const MINI_BOSS_CHARGE_SPEED = 540;
export const MINI_BOSS_CHARGE_AIM_MS = 720;
export const MINI_BOSS_CHARGE_LOCK_MS = 600;
export const MINI_BOSS_CHASE_MS = 2000;
export const MINI_BOSS_RECOVER_MS = 480;
export const MINI_BOSS_VOLLEY_GAP_MS = 280;
export const MINI_BOSS_VOLLEY_COUNT = 9;
export const MINI_BOSS_PROJECTILE_SPEED = 96;
export const MINI_BOSS_PROJECTILE_RADIUS = 8;
export const MINI_BOSS_PROJECTILE_DAMAGE = 14;
export const MINI_BOSS_PROJECTILE_COLOR = 0xff_6a_3a;
/** Marge hors murs, alignée sur `projectileOutOfArena`. */
export const MINI_BOSS_PROJECTILE_ARENA_PAD = 80;

/** Diagonale complète de l'arène, pads de sortie inclus. */
export function miniBossArenaTravelPx(): number {
  const spanX = ARENA.halfWidth * 2 + MINI_BOSS_PROJECTILE_ARENA_PAD * 2;
  const spanY = ARENA.halfHeight * 2 + MINI_BOSS_PROJECTILE_ARENA_PAD * 2;
  return Math.hypot(spanX, spanY);
}

/** Durée de vie assez longue pour traverser l'arène ; la sortie de map nettoie ensuite. */
export const MINI_BOSS_PROJECTILE_LIFETIME =
  miniBossArenaTravelPx() / MINI_BOSS_PROJECTILE_SPEED + 2;

export const MINI_BOSS_SCRAP_PACKETS = 4;
export const MINI_BOSS_SCRAPS_PER_PACKET = 8;
export const MINI_BOSS_TOAST = "Broyeur vaincu";
export const MINI_BOSS_TOAST_LIFE_MS = 1400;

export const MINI_BOSS_CORRIDOR_AIM = 0xff_8a_3d;
export const MINI_BOSS_CORRIDOR_LOCK = 0xff_3a_3a;
export const MINI_BOSS_HP_BAR_FILL = 0xff_6a_3a;
export const MINI_BOSS_HP_BAR_BACK = 0x1a_10_14;
export const MINI_BOSS_OFFSCREEN_COLOR = 0xff_8a_3d;

export const MINI_BOSS_DEF: EnemyDef = {
  id: MINI_BOSS_ENEMY_ID,
  name: MINI_BOSS_NAME,
  maxHp: MINI_BOSS_MAX_HP,
  moveSpeed: MINI_BOSS_MOVE_SPEED,
  contactDamage: MINI_BOSS_CONTACT_DAMAGE,
  radius: MINI_BOSS_RADIUS,
  xp: MINI_BOSS_XP,
  color: MINI_BOSS_COLOR,
  behavior: "miniboss",
  shape: "crusher",
  canBeElite: false,
};

export function isMiniBossId(enemyId: string): boolean {
  return enemyId === MINI_BOSS_ENEMY_ID;
}
