import { CAPACITOR_OBJECT_ID } from "./objects";
import { BIG_BOSS_TIME_MS, MINI_BOSS_TIME_MS } from "./run";

export const CHALLENGE_IDS = [
  "markedHorde",
  "noDamage",
  "noDash",
  "ephemeralChest",
  "goldenMob",
] as const;

export type ChallengeId = (typeof CHALLENGE_IDS)[number];

export interface ChallengeDef {
  id: ChallengeId;
  name: string;
  goal: string;
  durationMs: number;
}

/** Première apparition vers 05:00, décalée de la Tour radio (03:00). */
export const CHALLENGE_TERMINAL_FIRST_MS = 300_000;
/** Cadence approximative ensuite, décalée du planning Tour radio. */
export const CHALLENGE_TERMINAL_INTERVAL_MS = 240_000;
/** Plafond de terminaux encore inutilisés. */
export const CHALLENGE_TERMINAL_MAX_UNUSED = 2;
/** Fenêtre interdite autour de 10:00 et 20:00. */
export const CHALLENGE_TERMINAL_BOSS_WINDOW_MS = 20_000;

export const CHALLENGE_TERMINAL_ZONE_RADIUS = 150;
export const CHALLENGE_TERMINAL_BODY_RADIUS = 20;
export const CHALLENGE_TERMINAL_INTERACT_RADIUS = 72;
export const CHALLENGE_TERMINAL_WALL_MARGIN = 96;
export const CHALLENGE_TERMINAL_SPAWN_MIN_DIST = 500;
export const CHALLENGE_TERMINAL_SPAWN_MAX_DIST = 900;
export const CHALLENGE_TERMINAL_PLACE_ATTEMPTS = 48;
export const CHALLENGE_TERMINAL_MIN_SEPARATION = 280;
export const CHALLENGE_TERMINAL_NEAR_PLAYER_DIST = 240;
export const CHALLENGE_TERMINAL_FADE_IN_MS = 480;
export const CHALLENGE_TERMINAL_FADE_OUT_MS = 420;
export const CHALLENGE_TERMINAL_HUD_MS = 2600;
export const CHALLENGE_TERMINAL_TOAST_LIFE_MS = 1100;
export const CHALLENGE_BANNER_MS = 2400;
/** Aucun ennemi ne spawn dans le rayon du terminal plus cette marge. */
export const CHALLENGE_TERMINAL_SPAWN_MARGIN = 120;

export const CHALLENGE_HORDE_COUNT_MIN = 12;
export const CHALLENGE_HORDE_COUNT_MAX = 15;
export const CHALLENGE_HORDE_DURATION_MS = 25_000;
export const CHALLENGE_HORDE_SPAWN_MIN_DIST = 200;
export const CHALLENGE_HORDE_SPAWN_MAX_DIST = 340;
export const CHALLENGE_NO_DAMAGE_DURATION_MS = 15_000;
export const CHALLENGE_NO_DASH_DURATION_MS = 20_000;
export const CHALLENGE_CHEST_DURATION_MS = 12_000;
export const CHALLENGE_CHEST_SPAWN_MIN_DIST = 400;
export const CHALLENGE_CHEST_SPAWN_MAX_DIST = 600;
export const CHALLENGE_CHEST_RADIUS = 18;
export const CHALLENGE_CHEST_INTERACT_RADIUS = 72;
export const CHALLENGE_GOLDEN_DURATION_MS = 20_000;
export const CHALLENGE_GOLDEN_SPAWN_MIN_DIST = 220;
export const CHALLENGE_GOLDEN_SPAWN_MAX_DIST = 320;
/** Vitesse du Mob doré : 90 % de la marche de l'exo-squelette, rattrapable sans dash. */
export const CHALLENGE_GOLDEN_SPEED_RATIO = 0.9;
export const CHALLENGE_GOLDEN_WALL_SENSE = 110;
export const CHALLENGE_GOLDEN_OBSTACLE_SENSE = 56;
export const CHALLENGE_GOLDEN_STUCK_MS = 500;
/** Déplacement minimal, en px/s, en dessous duquel le Mob doré est considéré coincé. */
export const CHALLENGE_GOLDEN_STUCK_MOVE_PX = 18;
export const CHALLENGE_SCRAP_BASE = 28;
export const CHALLENGE_SCRAP_PACKETS = 4;

export const CHALLENGE_TERMINAL_BODY_COLOR = 0x2a_22_38;
export const CHALLENGE_TERMINAL_FRAME_COLOR = 0xe0_b0_ff;
export const CHALLENGE_TERMINAL_CORE_COLOR = 0xc5_6b_ff;
export const CHALLENGE_TERMINAL_ARROW_COLOR = 0xd4_a4_ff;
export const CHALLENGE_MARK_COLOR = 0xff_7a_d9;
export const CHALLENGE_CHEST_BODY_COLOR = 0x1a_2a_22;
export const CHALLENGE_CHEST_FRAME_COLOR = 0x7d_ff_b3;
export const CHALLENGE_CHEST_CORE_COLOR = 0x3e_e0_c8;
export const CHALLENGE_GOLDEN_COLOR = 0xff_d2_4a;
export const CHALLENGE_GOLDEN_CORE_COLOR = 0xff_f1_b0;

/** Même pool d'objets que la Tour radio. */
export const CHALLENGE_OBJECT_POOL: ReadonlyArray<string> = [CAPACITOR_OBJECT_ID];

export const CHALLENGES: Record<ChallengeId, ChallengeDef> = {
  markedHorde: {
    id: "markedHorde",
    name: "Horde marquée",
    goal: "Éliminer la horde marquée",
    durationMs: CHALLENGE_HORDE_DURATION_MS,
  },
  noDamage: {
    id: "noDamage",
    name: "Zéro dégât",
    goal: "Ne subir aucun dégât",
    durationMs: CHALLENGE_NO_DAMAGE_DURATION_MS,
  },
  noDash: {
    id: "noDash",
    name: "Pas de dash",
    goal: "Survivre sans dasher",
    durationMs: CHALLENGE_NO_DASH_DURATION_MS,
  },
  ephemeralChest: {
    id: "ephemeralChest",
    name: "Coffre éphémère",
    goal: "Ouvrir le coffre avant disparition",
    durationMs: CHALLENGE_CHEST_DURATION_MS,
  },
  goldenMob: {
    id: "goldenMob",
    name: "Mob doré",
    goal: "Détruire le mob doré",
    durationMs: CHALLENGE_GOLDEN_DURATION_MS,
  },
};

export function isChallengeId(value: string): value is ChallengeId {
  return (CHALLENGE_IDS as ReadonlyArray<string>).includes(value);
}

export function challengeDef(id: ChallengeId): ChallengeDef {
  return CHALLENGES[id];
}

export function nextChallengeId(current: ChallengeId | null): ChallengeId | null {
  if (current === null) {
    return CHALLENGE_IDS[0] ?? null;
  }
  const index = CHALLENGE_IDS.indexOf(current);
  if (index < 0 || index >= CHALLENGE_IDS.length - 1) {
    return null;
  }
  return CHALLENGE_IDS[index + 1] ?? null;
}

export function formatForcedChallengeLabel(id: ChallengeId | null): string {
  if (!id) {
    return "Défi : aléatoire";
  }
  return `Défi : ${CHALLENGES[id].name}`;
}

export function challengeTerminalOverlapsBossWindow(timeMs: number): boolean {
  const pad = CHALLENGE_TERMINAL_BOSS_WINDOW_MS;
  return (
    (timeMs >= MINI_BOSS_TIME_MS - pad && timeMs <= MINI_BOSS_TIME_MS + pad) ||
    (timeMs >= BIG_BOSS_TIME_MS - pad && timeMs <= BIG_BOSS_TIME_MS + pad)
  );
}

export function nextChallengeTerminalBossWindowResumeMs(timeMs: number): number | null {
  const pad = CHALLENGE_TERMINAL_BOSS_WINDOW_MS;
  if (timeMs >= MINI_BOSS_TIME_MS - pad && timeMs <= MINI_BOSS_TIME_MS + pad) {
    return MINI_BOSS_TIME_MS + pad + 1;
  }
  if (timeMs >= BIG_BOSS_TIME_MS - pad && timeMs <= BIG_BOSS_TIME_MS + pad) {
    return BIG_BOSS_TIME_MS + pad + 1;
  }
  return null;
}

export function challengeProgressRatio(remainingMs: number, durationMs: number): number {
  if (!(durationMs > 0)) {
    return 0;
  }
  return Math.max(0, Math.min(1, 1 - remainingMs / durationMs));
}

export function formatChallengeTimerHud(remainingMs: number): string {
  const seconds = Math.max(0, remainingMs) / 1000;
  return `${seconds.toFixed(1)} s`;
}

export function challengeTerminalFadeIn(ageMs: number): number {
  if (!(CHALLENGE_TERMINAL_FADE_IN_MS > 0)) {
    return 1;
  }
  return Math.max(0, Math.min(1, ageMs / CHALLENGE_TERMINAL_FADE_IN_MS));
}

export function challengeTerminalVisualFade(ageMs: number, fadeOutMs: number): number {
  const fadeIn = challengeTerminalFadeIn(ageMs);
  if (!(fadeOutMs > 0) || !(CHALLENGE_TERMINAL_FADE_OUT_MS > 0)) {
    return fadeIn;
  }
  return fadeIn * Math.max(0, Math.min(1, fadeOutMs / CHALLENGE_TERMINAL_FADE_OUT_MS));
}

export function formatChallengeInteractPrompt(ready: boolean): string {
  return ready ? "[E] Défi" : "Défi";
}

export function formatEphemeralChestPrompt(ready: boolean): string {
  return ready ? "[E] Coffre" : "Coffre";
}
