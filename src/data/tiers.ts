import { isBigBossId } from "./boss";
import { isMiniBossId } from "./miniboss";
import { RUN_DURATION_MS } from "./run";

export const MIN_DIFFICULTY_TIER = 1;
export const MAX_DIFFICULTY_TIER = 2;
export const DEFAULT_DIFFICULTY_TIER = 1;
export const TIER_2_UNLOCK_HINT = "Vaincre le Noyau Oméga (Palier 1)";

export const MASTERY_XP_DEGRESSIVE_BASE = 3;
export const MASTERY_XP_DEGRESSIVE_DELTA_K = 2;

export const TEMPORAL_HP_START = 1;
export const TEMPORAL_HP_END = 4;
export const TEMPORAL_DAMAGE_START = 1;
export const TEMPORAL_DAMAGE_END = 1.6;
export const TEMPORAL_XP_START = 1;
export const TEMPORAL_XP_END = 1.8;
export const TEMPORAL_SCRAP_START = 1;
export const TEMPORAL_SCRAP_END = 1.5;
export const TEMPORAL_SPEED_START = 1;
export const TEMPORAL_SPEED_END = 1.22;

export interface DifficultyTierDef {
  id: number;
  name: string;
  hpMultiplier: number;
  damageMultiplier: number;
  masteryXpMultiplier: number;
  scrapMultiplier: number;
  unlockHint: string;
}

export const DIFFICULTY_TIERS: Record<number, DifficultyTierDef> = {
  1: {
    id: 1,
    name: "Palier 1",
    hpMultiplier: 1,
    damageMultiplier: 1,
    masteryXpMultiplier: 1,
    scrapMultiplier: 1,
    unlockHint: "",
  },
  2: {
    id: 2,
    name: "Palier 2",
    hpMultiplier: 2.1,
    damageMultiplier: 1.45,
    masteryXpMultiplier: 1.75,
    scrapMultiplier: 1.35,
    unlockHint: TIER_2_UNLOCK_HINT,
  },
};

export function clampDifficultyTier(tier: number): number {
  if (!Number.isFinite(tier)) {
    return DEFAULT_DIFFICULTY_TIER;
  }
  return Math.min(MAX_DIFFICULTY_TIER, Math.max(MIN_DIFFICULTY_TIER, Math.floor(tier)));
}

export function clampHighestUnlockedTier(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_DIFFICULTY_TIER;
  }
  return Math.max(MIN_DIFFICULTY_TIER, Math.floor(value));
}

export function clampSelectedTier(selected: number, highestUnlocked: number): number {
  const highest = Math.min(MAX_DIFFICULTY_TIER, clampHighestUnlockedTier(highestUnlocked));
  return Math.min(highest, clampDifficultyTier(selected));
}

export function difficultyTierDef(tier: number): DifficultyTierDef {
  const def = DIFFICULTY_TIERS[clampDifficultyTier(tier)] ?? DIFFICULTY_TIERS[DEFAULT_DIFFICULTY_TIER];
  if (!def) {
    throw new Error("Palier de difficulté manquant");
  }
  return def;
}

export function formatDifficultyTierName(tier: number): string {
  return difficultyTierDef(tier).name;
}

/** Δ = max(0, palier le plus haut débloqué − palier joué). */
export function masteryXpTierDelta(highestUnlockedTier: number, currentTier: number): number {
  return Math.max(0, clampHighestUnlockedTier(highestUnlockedTier) - clampDifficultyTier(currentTier));
}

/** M(Δ) = 3 / (3 + 2 · Δ²), équivalent à 1 / (1 + (2/3) · Δ²). */
export function masteryXpDegressiveFactor(highestUnlockedTier: number, currentTier: number): number {
  const delta = masteryXpTierDelta(highestUnlockedTier, currentTier);
  return (
    MASTERY_XP_DEGRESSIVE_BASE /
    (MASTERY_XP_DEGRESSIVE_BASE + MASTERY_XP_DEGRESSIVE_DELTA_K * delta * delta)
  );
}

export function effectiveMasteryXpMultiplier(tier: number, highestUnlockedTier: number): number {
  return difficultyTierDef(tier).masteryXpMultiplier * masteryXpDegressiveFactor(highestUnlockedTier, tier);
}

export function formatMasteryXpPercent(multiplier: number): string {
  const percent = Math.round(Math.max(0, multiplier) * 100);
  return `${percent} %`;
}

export function runTimeProgress(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return 0;
  }
  return Math.min(1, elapsedMs / RUN_DURATION_MS);
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export function temporalHpMultiplier(elapsedMs: number): number {
  return lerp(TEMPORAL_HP_START, TEMPORAL_HP_END, runTimeProgress(elapsedMs));
}

export function temporalDamageMultiplier(elapsedMs: number): number {
  return lerp(TEMPORAL_DAMAGE_START, TEMPORAL_DAMAGE_END, runTimeProgress(elapsedMs));
}

export function temporalXpMultiplier(elapsedMs: number): number {
  return lerp(TEMPORAL_XP_START, TEMPORAL_XP_END, runTimeProgress(elapsedMs));
}

export function temporalScrapMultiplier(elapsedMs: number): number {
  return lerp(TEMPORAL_SCRAP_START, TEMPORAL_SCRAP_END, runTimeProgress(elapsedMs));
}

export function temporalSpeedMultiplier(elapsedMs: number): number {
  return lerp(TEMPORAL_SPEED_START, TEMPORAL_SPEED_END, runTimeProgress(elapsedMs));
}

export function isBossEnemyId(enemyId: string): boolean {
  return isMiniBossId(enemyId) || isBigBossId(enemyId);
}

export function enemyHpMultiplier(tier: number, elapsedMs: number, boss: boolean): number {
  const tierMul = difficultyTierDef(tier).hpMultiplier;
  return boss ? tierMul : tierMul * temporalHpMultiplier(elapsedMs);
}

export function enemyDamageMultiplier(tier: number, elapsedMs: number, boss: boolean): number {
  const tierMul = difficultyTierDef(tier).damageMultiplier;
  return boss ? tierMul : tierMul * temporalDamageMultiplier(elapsedMs);
}

export function enemyRunXpMultiplier(elapsedMs: number, boss: boolean): number {
  return boss ? 1 : temporalXpMultiplier(elapsedMs);
}

export function enemyMasteryXpMultiplier(
  tier: number,
  highestUnlockedTier: number,
  elapsedMs: number,
  boss: boolean,
): number {
  const base = effectiveMasteryXpMultiplier(tier, highestUnlockedTier);
  return boss ? base : base * temporalXpMultiplier(elapsedMs);
}

export function enemyScrapMultiplier(tier: number, elapsedMs: number, boss: boolean): number {
  const tierMul = difficultyTierDef(tier).scrapMultiplier;
  return boss ? tierMul : tierMul * temporalScrapMultiplier(elapsedMs);
}

export function scaledScrapAmount(baseAmount: number, multiplier: number): number {
  const scaled = Math.round(Math.max(0, baseAmount) * Math.max(0, multiplier));
  return Math.max(1, scaled);
}

export function scaledMasteryXp(baseAmount: number, multiplier: number): number {
  return Math.max(0, Math.floor(Math.max(0, baseAmount) * Math.max(0, multiplier)));
}
