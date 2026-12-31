import { LOW_HP_RATIO, RUN_DURATION_MS, formatScrapChestPrompt } from "../data";

const UI_NUMBER_EPSILON = 1e-6;

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function clampRunTimeMs(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) {
    return 0;
  }
  return Math.min(RUN_DURATION_MS, ms);
}

export function formatRunTimerHud(ms: number): string {
  return `${formatTime(clampRunTimeMs(ms))} / ${formatTime(RUN_DURATION_MS)}`;
}

export function formatMiniBossHpHud(name: string, hp: number, maxHp: number): string {
  return `${name}  ${Math.ceil(Math.max(0, hp))} / ${Math.ceil(Math.max(0, maxHp))}`;
}

export function formatBigBossHpHud(name: string, hp: number, maxHp: number, phase2: boolean): string {
  const base = formatMiniBossHpHud(name, hp, maxHp);
  return phase2 ? `${base}  ·  Phase 2` : base;
}

export function runTimerProgress(ms: number): number {
  return clamp01(clampRunTimeMs(ms) / RUN_DURATION_MS);
}

export function clamp01(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

/** Affiche un nombre sans artefact IEEE 754 (`3.4499999999999997`, `102.00000000000001`). */
export function formatUiNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const nearest = Math.round(value);
  if (Math.abs(value - nearest) < UI_NUMBER_EPSILON) {
    return `${nearest}`;
  }
  return value.toFixed(decimals);
}

export function formatRunXpHud(level: number, xp: number, xpToNext: number): string {
  return `Niv. ${Math.max(1, Math.floor(level))}  ${Math.max(0, Math.floor(xp))} / ${Math.max(0, Math.floor(xpToNext))}`;
}

export function formatHpHud(hp: number, maxHp: number): string {
  return `${Math.ceil(Math.max(0, hp))} / ${Math.ceil(Math.max(0, maxHp))}`;
}

export function formatScrapsHud(scraps: number): string {
  return `Scraps ${Math.max(0, Math.floor(scraps))}`;
}

export function formatCreditsHud(credits: number): string {
  return `Crédits ${Math.max(0, Math.floor(credits))}`;
}

export function formatCreditsGain(credits: number): string {
  return `+${Math.max(0, Math.floor(credits))} Crédits`;
}

export function formatCreditsBalance(credits: number): string {
  return `Crédits ${Math.max(0, Math.floor(credits))}`;
}

export function formatChestPrompt(cost: number, ready: boolean): string {
  return formatScrapChestPrompt(cost, ready);
}

export function isLowHp(hp: number, maxHp: number): boolean {
  if (maxHp <= 0) {
    return hp <= 0;
  }
  return hp / maxHp < LOW_HP_RATIO;
}
