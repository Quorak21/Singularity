import { BIG_BOSS_TIME_MS, MINI_BOSS_TIME_MS, RUN_DURATION_MS } from "./run";
import { difficultyTierDef, isBossEnemyId } from "./tiers";

export type DynamicEventId = "lightningStorm" | "energyOutage" | "gravityShift";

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
export const GRAVITY_SHIFT_DURATION_MS = 18_000;
export const DYNAMIC_EVENT_MAX_DURATION_MS = Math.max(
  LIGHTNING_STORM_DURATION_MS,
  ENERGY_OUTAGE_DURATION_MS,
  GRAVITY_SHIFT_DURATION_MS,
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

export const GRAVITY_WELL_COUNT_MIN = 5;
export const GRAVITY_WELL_COUNT_MAX = 6;
export const GRAVITY_WELL_NEAR_COUNT = 2;
export const GRAVITY_WELL_NEAR_MIN = 300;
export const GRAVITY_WELL_NEAR_MAX = 550;
export const GRAVITY_WELL_RADIUS_MIN = 420;
export const GRAVITY_WELL_RADIUS_MAX = 480;
export const GRAVITY_WELL_CORE_RADIUS = 46;
export const GRAVITY_WELL_PLAYER_CLEARANCE = 220;
export const GRAVITY_WELL_MIN_SEPARATION = 320;
export const GRAVITY_WELL_PLACE_ATTEMPTS = 56;
export const GRAVITY_WELL_FADE_MS = 520;
export const GRAVITY_WELL_MIN_DISTANCE = 1e-4;
/** Force au bord intérieur du rayon, avant la montée vers le centre. */
export const GRAVITY_WELL_EDGE_FORCE = 0.5;
/** Plafond d'attraction de l'exo-squelette, sous sa vitesse de marche. */
export const GRAVITY_PLAYER_PULL_RATIO = 0.7;
export const GRAVITY_ENEMY_PULL_SPEED = 248;
export const GRAVITY_LOOT_PULL_SPEED = 210;
export const GRAVITY_PROJECTILE_PULL_ACCEL = 680;
/** Broyeur et Noyau Oméga : attraction très faible. */
export const GRAVITY_BOSS_PULL_FACTOR = 0.08;
export const GRAVITY_WELL_SPIN_RAD_PER_SEC = 0.55;

export const GRAVITY_WELL_CORE_COLOR = 0x14_08_1c;
export const GRAVITY_WELL_RING_COLOR = 0xc5_6b_ff;
export const GRAVITY_WELL_RING_MAGENTA = 0xff_4a_d2;
export const GRAVITY_WELL_RADIUS_COLOR = 0x8a_4d_ff;

export const DYNAMIC_EVENT_IDS: ReadonlyArray<DynamicEventId> = [
  "lightningStorm",
  "energyOutage",
  "gravityShift",
];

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
  gravityShift: {
    id: "gravityShift",
    name: "Anomalie gravitationnelle",
    hudTitle: "Anomalie gravitationnelle !",
    hudDetail: "Puits gravitationnels : attraction sans dégâts",
    durationMs: GRAVITY_SHIFT_DURATION_MS,
  },
};

/** Intensité ~50 % au bord intérieur, 100 % au centre, sans NaN si la distance est nulle. */
export function gravityWellFalloff(distance: number, radius: number): number {
  if (!(radius > 0) || !Number.isFinite(distance) || distance >= radius) {
    return 0;
  }
  if (distance <= GRAVITY_WELL_MIN_DISTANCE) {
    return 1;
  }
  const t = 1 - distance / radius;
  return GRAVITY_WELL_EDGE_FORCE + (1 - GRAVITY_WELL_EDGE_FORCE) * t;
}

export function gravityShiftFade(remainingMs: number, durationMs: number): number {
  if (!(durationMs > 0) || remainingMs <= 0) {
    return 0;
  }
  const fadeMs = GRAVITY_WELL_FADE_MS;
  if (!(fadeMs > 0)) {
    return 1;
  }
  const elapsed = Math.max(0, durationMs - remainingMs);
  const fadeIn = Math.min(1, elapsed / fadeMs);
  const fadeOut = Math.min(1, remainingMs / fadeMs);
  return Math.max(0, Math.min(fadeIn, fadeOut));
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
