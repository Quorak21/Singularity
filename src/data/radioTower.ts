import { CAPACITOR_OBJECT_ID } from "./objects";
import { BIG_BOSS_TIME_MS, MINI_BOSS_TIME_MS } from "./run";

/** Première Tour radio vers 03:00. */
export const RADIO_TOWER_FIRST_MS = 180_000;
/** Cadence approximative ensuite. */
export const RADIO_TOWER_INTERVAL_MS = 240_000;
/** Plafond de tours encore chargeables en même temps. */
export const RADIO_TOWER_MAX_ACTIVE = 3;
/** Fenêtre interdite autour de 10:00 et 20:00. */
export const RADIO_TOWER_BOSS_WINDOW_MS = 20_000;

export const RADIO_TOWER_CHARGE_MS = 7000;
export const RADIO_TOWER_CHARGE_RADIUS = 180;
export const RADIO_TOWER_BODY_RADIUS = 22;
export const RADIO_TOWER_WALL_MARGIN = 96;
export const RADIO_TOWER_SPAWN_MIN_DIST = 500;
export const RADIO_TOWER_SPAWN_MAX_DIST = 900;
export const RADIO_TOWER_PLACE_ATTEMPTS = 48;
export const RADIO_TOWER_MIN_SEPARATION = 280;
export const RADIO_TOWER_NEAR_PLAYER_DIST = 240;
export const RADIO_TOWER_FADE_IN_MS = 480;
export const RADIO_TOWER_FADE_OUT_MS = 420;
export const RADIO_TOWER_CHARGE_RESET_MS = 420;
export const RADIO_TOWER_HUD_MS = 2600;
export const RADIO_TOWER_TOAST_LIFE_MS = 1100;
/** Aucun ennemi ne spawn dans le rayon de charge plus cette marge. */
export const RADIO_TOWER_SPAWN_MARGIN = 120;

export const RADIO_TOWER_MAST_COLOR = 0x8a_96_9e;
export const RADIO_TOWER_FRAME_COLOR = 0xc5_d0_d6;
export const RADIO_TOWER_DISH_COLOR = 0x3e_e0_ff;
export const RADIO_TOWER_RING_COLOR = 0x3e_e0_ff;
export const RADIO_TOWER_PROGRESS_COLOR = 0xff_c1_4a;
export const RADIO_TOWER_FILL_COLOR = 0x3e_e0_ff;
export const RADIO_TOWER_TRACK_COLOR = 0x08_10_14;
export const RADIO_TOWER_ARROW_COLOR = 0x7e_d4_e4;

/** Pool d'objets de la Tour radio. Ajouter un ID ici suffit à l'inclure. */
export const RADIO_TOWER_OBJECT_POOL: ReadonlyArray<string> = [CAPACITOR_OBJECT_ID];

export function radioTowerOverlapsBossWindow(timeMs: number): boolean {
  const pad = RADIO_TOWER_BOSS_WINDOW_MS;
  return (
    (timeMs >= MINI_BOSS_TIME_MS - pad && timeMs <= MINI_BOSS_TIME_MS + pad) ||
    (timeMs >= BIG_BOSS_TIME_MS - pad && timeMs <= BIG_BOSS_TIME_MS + pad)
  );
}

export function nextRadioTowerBossWindowResumeMs(timeMs: number): number | null {
  const pad = RADIO_TOWER_BOSS_WINDOW_MS;
  if (timeMs >= MINI_BOSS_TIME_MS - pad && timeMs <= MINI_BOSS_TIME_MS + pad) {
    return MINI_BOSS_TIME_MS + pad + 1;
  }
  if (timeMs >= BIG_BOSS_TIME_MS - pad && timeMs <= BIG_BOSS_TIME_MS + pad) {
    return BIG_BOSS_TIME_MS + pad + 1;
  }
  return null;
}

export function radioTowerChargeRatio(chargeMs: number, durationMs = RADIO_TOWER_CHARGE_MS): number {
  if (!(durationMs > 0)) {
    return 0;
  }
  return Math.max(0, Math.min(1, chargeMs / durationMs));
}

export function formatRadioTowerChargeHud(displayChargeMs: number): string {
  const seconds = Math.max(0, displayChargeMs) / 1000;
  return `${seconds.toFixed(1)} s`;
}

export function radioTowerFadeIn(ageMs: number): number {
  if (!(RADIO_TOWER_FADE_IN_MS > 0)) {
    return 1;
  }
  return Math.max(0, Math.min(1, ageMs / RADIO_TOWER_FADE_IN_MS));
}

export function radioTowerVisualFade(ageMs: number, fadeOutMs: number): number {
  const fadeIn = radioTowerFadeIn(ageMs);
  if (!(fadeOutMs > 0) || !(RADIO_TOWER_FADE_OUT_MS > 0)) {
    return fadeIn;
  }
  return fadeIn * Math.max(0, Math.min(1, fadeOutMs / RADIO_TOWER_FADE_OUT_MS));
}
