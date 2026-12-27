import { difficultyTierDef, isBossEnemyId } from "./tiers";

export type DynamicEventId = "lightningStorm";

export interface DynamicEventDef {
  id: DynamicEventId;
  name: string;
  hudTitle: string;
  hudDetail: string;
  durationMs: number;
}

/** Premier événement vers 02:30, puis intervalle régulier. */
export const DYNAMIC_EVENT_FIRST_MS = 150_000;
export const DYNAMIC_EVENT_INTERVAL_MS = 195_000;

export const LIGHTNING_STORM_DURATION_MS = 22_000;
export const LIGHTNING_STRIKE_RADIUS = 60;
export const LIGHTNING_TELEGRAPH_MS = 1100;
export const LIGHTNING_BLAST_MS = 220;
export const LIGHTNING_STRIKE_INTERVAL_MIN_MS = 450;
export const LIGHTNING_STRIKE_INTERVAL_MAX_MS = 600;
export const LIGHTNING_MAX_STRIKES = 8;
export const LIGHTNING_SPAWN_RADIUS_MIN = 28;
export const LIGHTNING_SPAWN_RADIUS_MAX = 248;
export const LIGHTNING_PLACE_ATTEMPTS = 16;
export const LIGHTNING_ENEMY_HP_RATIO = 0.3;
export const LIGHTNING_BOSS_HP_RATIO = 0.05;
export const LIGHTNING_PLAYER_DAMAGE = 18;

export const LIGHTNING_TELEGRAPH_COLOR = 0x3e_e0_ff;
export const LIGHTNING_FILL_COLOR = 0x7a_f0_ff;
export const LIGHTNING_RING_COLOR = 0xb8_f7_ff;
export const LIGHTNING_BOLT_COLOR = 0xf4_fe_ff;
export const LIGHTNING_BOLT_CORE_COLOR = 0x3e_e0_ff;

export const DYNAMIC_EVENT_IDS: ReadonlyArray<DynamicEventId> = ["lightningStorm"];

export const DYNAMIC_EVENTS: Record<DynamicEventId, DynamicEventDef> = {
  lightningStorm: {
    id: "lightningStorm",
    name: "Tempête d'éclairs",
    hudTitle: "TEMPÊTE D'ÉCLAIRS",
    hudDetail: "Éclairs : dégâts ennemis & joueur",
    durationMs: LIGHTNING_STORM_DURATION_MS,
  },
};

export function isDynamicEventId(value: string): value is DynamicEventId {
  return value === "lightningStorm";
}

export function dynamicEventDef(id: DynamicEventId): DynamicEventDef {
  const def = DYNAMIC_EVENTS[id];
  if (!def) {
    throw new Error("Événement dynamique manquant");
  }
  return def;
}

/** Dégâts d'éclair : 30 % des PV max, 5 % pour le Broyeur et le Noyau Oméga. */
export function lightningEnemyDamage(maxHp: number, enemyId: string): number {
  const ratio = isBossEnemyId(enemyId) ? LIGHTNING_BOSS_HP_RATIO : LIGHTNING_ENEMY_HP_RATIO;
  return Math.max(0, maxHp) * ratio;
}

/** Dégâts d'éclair au joueur : base × dégâts de palier. */
export function lightningPlayerDamage(tier: number): number {
  return LIGHTNING_PLAYER_DAMAGE * difficultyTierDef(tier).damageMultiplier;
}
