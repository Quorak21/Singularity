import { BIG_BOSS_TIME_MS, MINI_BOSS_TIME_MS, RUN_DURATION_MS } from "./run";
import { difficultyTierDef, isBossEnemyId } from "./tiers";

export type DynamicEventId = "lightningStorm" | "energyOutage";

export interface DynamicEventDef {
  id: DynamicEventId;
  name: string;
  hudTitle: string;
  hudDetail: string;
  durationMs: number;
}

/** Premier événement à 02:00, cadence fixe départ-à-départ ensuite. */
export const DYNAMIC_EVENT_FIRST_MS = 120_000;
export const DYNAMIC_EVENT_INTERVAL_MS = 165_000;

export const LIGHTNING_STORM_DURATION_MS = 22_000;
export const ENERGY_OUTAGE_DURATION_MS = 12_000;
export const DYNAMIC_EVENT_MAX_DURATION_MS = Math.max(
  LIGHTNING_STORM_DURATION_MS,
  ENERGY_OUTAGE_DURATION_MS,
);
/** 187 s : durée max + pause, pour 6 événements avant 20:00 quelle que soit la combinaison. */
export const DYNAMIC_EVENT_CADENCE_MS =
  DYNAMIC_EVENT_MAX_DURATION_MS + DYNAMIC_EVENT_INTERVAL_MS;

export const LIGHTNING_STRIKE_RADIUS = 60;
export const LIGHTNING_TELEGRAPH_MS = 1100;
export const LIGHTNING_BLAST_MS = 220;
export const LIGHTNING_STRIKE_INTERVAL_MIN_MS = 130;
export const LIGHTNING_STRIKE_INTERVAL_MAX_MS = 190;
export const LIGHTNING_MAX_STRIKES = 28;
export const LIGHTNING_PLACE_ATTEMPTS = 24;
export const LIGHTNING_ENEMY_HP_RATIO = 0.2;
export const LIGHTNING_BOSS_HP_RATIO = 0.05;
export const LIGHTNING_PLAYER_DAMAGE = 18;

export const LIGHTNING_TELEGRAPH_COLOR = 0x3e_e0_ff;
export const LIGHTNING_FILL_COLOR = 0x7a_f0_ff;
export const LIGHTNING_RING_COLOR = 0xb8_f7_ff;
export const LIGHTNING_BOLT_COLOR = 0xf4_fe_ff;
export const LIGHTNING_BOLT_CORE_COLOR = 0x3e_e0_ff;

export const ENERGY_OUTAGE_GRID_MINOR = 0x3a_24_20;
export const ENERGY_OUTAGE_GRID_MAJOR = 0x8a_4a_32;
export const ENERGY_OUTAGE_BORDER_COLOR = 0xc4_5a_32;
export const ENERGY_OUTAGE_BACKGROUND = 0x12_0c_0a;
export const ENERGY_OUTAGE_AMBIANCE_FADE = 0.08;

export const DYNAMIC_EVENT_IDS: ReadonlyArray<DynamicEventId> = ["lightningStorm", "energyOutage"];

export const DYNAMIC_EVENTS: Record<DynamicEventId, DynamicEventDef> = {
  lightningStorm: {
    id: "lightningStorm",
    name: "Tempête d'éclairs",
    hudTitle: "Tempête en cours !",
    hudDetail: "Éclairs : dégâts ennemis & joueur",
    durationMs: LIGHTNING_STORM_DURATION_MS,
  },
  energyOutage: {
    id: "energyOutage",
    name: "Panne énergétique",
    hudTitle: "Panne énergétique !",
    hudDetail: "Tirs et lasers coupés, armes physiques actives",
    durationMs: ENERGY_OUTAGE_DURATION_MS,
  },
};

export function isDynamicEventId(value: string): value is DynamicEventId {
  return value === "lightningStorm" || value === "energyOutage";
}

export function dynamicEventDef(id: DynamicEventId): DynamicEventDef {
  const def = DYNAMIC_EVENTS[id];
  if (!def) {
    throw new Error("Événement dynamique manquant");
  }
  return def;
}

export function weaponDisabledDuringEnergyOutage(physical: boolean): boolean {
  return !physical;
}

/** Un événement qui commence à `startMs` et dure `durationMs` recouvre 10:00 ou 20:00. */
export function dynamicEventOverlapsBossWindow(startMs: number, durationMs: number): boolean {
  const endMs = startMs + Math.max(0, durationMs);
  return (
    (startMs < MINI_BOSS_TIME_MS && endMs > MINI_BOSS_TIME_MS) ||
    (startMs < BIG_BOSS_TIME_MS && endMs > BIG_BOSS_TIME_MS)
  );
}

export function nextBossWindowResumeMs(startMs: number, durationMs: number): number | null {
  if (startMs < MINI_BOSS_TIME_MS && startMs + durationMs > MINI_BOSS_TIME_MS) {
    return MINI_BOSS_TIME_MS;
  }
  if (startMs < BIG_BOSS_TIME_MS && startMs + durationMs > BIG_BOSS_TIME_MS) {
    return BIG_BOSS_TIME_MS;
  }
  return null;
}

/** Créneaux naturels jusqu'à `untilMs` exclu, cadence fixe depuis 02:00. */
export function scheduledDynamicEventStarts(untilMs = RUN_DURATION_MS): Array<number> {
  const starts: Array<number> = [];
  for (
    let startMs = DYNAMIC_EVENT_FIRST_MS;
    startMs < untilMs;
    startMs += DYNAMIC_EVENT_CADENCE_MS
  ) {
    starts.push(startMs);
  }
  return starts;
}

/** Dégâts d'éclair : 20 % des PV max, 5 % pour le Broyeur et le Noyau Oméga. */
export function lightningEnemyDamage(maxHp: number, enemyId: string): number {
  const ratio = isBossEnemyId(enemyId) ? LIGHTNING_BOSS_HP_RATIO : LIGHTNING_ENEMY_HP_RATIO;
  return Math.max(0, maxHp) * ratio;
}

/** Dégâts d'éclair au joueur : base × dégâts de palier. */
export function lightningPlayerDamage(tier: number): number {
  return LIGHTNING_PLAYER_DAMAGE * difficultyTierDef(tier).damageMultiplier;
}
