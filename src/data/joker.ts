import { CAPACITOR_OBJECT_ID } from "./objects";

export type JokerOutcomeId = "surpuissance" | "apocalypse" | "demon" | "medoc";

export interface JokerOutcomeDef {
  id: JokerOutcomeId;
  name: string;
  banner: string;
  description: string;
  durationMs: number;
  weight: number;
}

export const JOKER_OUTCOME_IDS: ReadonlyArray<JokerOutcomeId> = [
  "surpuissance",
  "apocalypse",
  "demon",
  "medoc",
];

export const JOKER_OUTCOMES: Record<JokerOutcomeId, JokerOutcomeDef> = {
  surpuissance: {
    id: "surpuissance",
    name: "Surpuissance",
    banner: "Surpuissance",
    description: "Dégâts ×2 et tirs plus larges pendant 20 s.",
    durationMs: 20_000,
    weight: 0.35,
  },
  apocalypse: {
    id: "apocalypse",
    name: "Apocalypse",
    banner: "APOCALYPSE",
    description: "Spawn décuplé, XP et Scraps ×3 pendant 20 s.",
    durationMs: 20_000,
    weight: 0.25,
  },
  demon: {
    id: "demon",
    name: "Le Démon",
    banner: "Le Démon",
    description: "Survivez 45 s. Il ne peut pas être détruit.",
    durationMs: 45_000,
    weight: 0.2,
  },
  medoc: {
    id: "medoc",
    name: "Médoc mystère",
    banner: "Médoc mystère",
    description: "Contrôles inversés, XP ×2 pendant 60 s.",
    durationMs: 60_000,
    weight: 0.2,
  },
};

/** Part des drops de perk qui sont un Joker. Très rare. */
export const PERK_JOKER_DROP_WEIGHT = 0.04;

export const JOKER_DROP_RADIUS = 32;
export const DEMON_SPAWN_MIN_DIST = 280;
export const JOKER_BANNER_HOLD_MS = 5000;
export const JOKER_BANNER_FADE_MS = 700;
export const JOKER_BANNER_MS = JOKER_BANNER_HOLD_MS + JOKER_BANNER_FADE_MS;
export const SURPUISSANCE_DAMAGE_MULT = 2;
export const SURPUISSANCE_SIZE_MULT = 1.6;
export const SURPUISSANCE_AURA_COLOR = 0xff_b0_62;
export const SURPUISSANCE_AURA_CORE = 0xff_e0_b0;

export const APOCALYPSE_SPAWN_MULT = 10;
export const APOCALYPSE_MAX_ENEMIES = 350;
export const APOCALYPSE_MAX_PURCHASES_PER_TICK = 28;
export const APOCALYPSE_KILL_XP_MULT = 3;
export const APOCALYPSE_KILL_SCRAP_MULT = 3;

export const DEMON_ENEMY_ID = "demon";
export const DEMON_NAME = "Le Démon";
export const DEMON_SPAWN_DIST = 600;
export const DEMON_SPEED_RATIO = 0.85;
export const DEMON_RADIUS = 30;
export const DEMON_CONTACT_DAMAGE = 32;
export const DEMON_MAX_HP = 99_999;
export const DEMON_COLOR = 0x6a_10_18;
export const DEMON_CORE_COLOR = 0x2a_06_0a;
export const DEMON_ACCENT_COLOR = 0xc4_28_32;
export const DEMON_REWARD_CHESTS = 4;
export const DEMON_REWARD_PACKETS = 8;
export const DEMON_OBJECT_POOL: ReadonlyArray<string> = [CAPACITOR_OBJECT_ID];
export const DEMON_PLACE_ATTEMPTS = 16;

export const MEDOC_XP_MULT = 2;
export const MEDOC_HUE_PERIOD_MS = 8000;
export const MEDOC_HUE_DEG = 16;
export const MEDOC_SATURATE = 0.9;
export const MEDOC_SWAY_AMPLITUDE_PX = 3.4;
export const MEDOC_SWAY_HZ = 0.32;
export const MEDOC_VISUAL_FADE_MS = 900;

export const JOKER_GIFT_COLOR = 0x3a_14_62;
export const JOKER_GIFT_CORE = 0xd8_c4_ff;
export const JOKER_GIFT_RIBBON = 0x6a_32_a8;
export const JOKER_GLOW_COLOR = 0x7a_48_c8;

export function isJokerOutcomeId(value: string): value is JokerOutcomeId {
  return value === "surpuissance" || value === "apocalypse" || value === "demon" || value === "medoc";
}

export function jokerOutcomeDef(id: JokerOutcomeId): JokerOutcomeDef {
  return JOKER_OUTCOMES[id];
}

export function jokerOutcomeFromRoll(roll: number): JokerOutcomeId {
  const clamped = Math.min(0.999999, Math.max(0, roll));
  let cursor = 0;
  for (const id of JOKER_OUTCOME_IDS) {
    cursor += JOKER_OUTCOMES[id].weight;
    if (clamped < cursor) {
      return id;
    }
  }
  return "surpuissance";
}

export function jokerOutcomeFromRollAmong(
  roll: number,
  ids: ReadonlyArray<JokerOutcomeId>,
): JokerOutcomeId {
  if (ids.length === 0) {
    return "surpuissance";
  }
  const total = ids.reduce((sum, id) => sum + JOKER_OUTCOMES[id].weight, 0);
  const clamped = Math.min(0.999999, Math.max(0, roll));
  let cursor = 0;
  for (const id of ids) {
    cursor += total <= 0 ? 1 / ids.length : JOKER_OUTCOMES[id].weight / total;
    if (clamped < cursor) {
      return id;
    }
  }
  return ids.at(-1) ?? "surpuissance";
}

export function nextJokerOutcomeId(current: JokerOutcomeId | null): JokerOutcomeId | null {
  if (current === null) {
    return JOKER_OUTCOME_IDS[0] ?? "surpuissance";
  }
  const index = JOKER_OUTCOME_IDS.indexOf(current);
  if (index < 0 || index >= JOKER_OUTCOME_IDS.length - 1) {
    return null;
  }
  return JOKER_OUTCOME_IDS[index + 1] ?? null;
}

export function formatForcedJokerLabel(outcome: JokerOutcomeId | null): string {
  if (outcome === null) {
    return "Joker : aléatoire";
  }
  return `Joker : ${jokerOutcomeDef(outcome).name}`;
}

export function formatJokerHudTime(remainingMs: number): string {
  return `${Math.max(0, remainingMs / 1000).toFixed(1)} s`;
}

export function jokerBannerFade(remainingMs: number): number {
  if (remainingMs <= 0) {
    return 0;
  }
  if (remainingMs >= JOKER_BANNER_FADE_MS) {
    return 1;
  }
  return remainingMs / JOKER_BANNER_FADE_MS;
}

export function medocHueDegrees(timeMs: number, fade: number): number {
  const period = Math.max(6000, MEDOC_HUE_PERIOD_MS);
  return Math.sin((timeMs / period) * Math.PI * 2) * MEDOC_HUE_DEG * fade;
}

export function medocSwayOffset(timeMs: number, fade: number): { x: number; y: number } {
  const amp = MEDOC_SWAY_AMPLITUDE_PX * fade;
  const t = (timeMs / 1000) * MEDOC_SWAY_HZ * Math.PI * 2;
  return {
    x: Math.sin(t) * amp,
    y: Math.cos(t * 0.73) * amp * 0.72,
  };
}
