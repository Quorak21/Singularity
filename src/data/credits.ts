import { MAX_DIFFICULTY_TIER, MIN_DIFFICULTY_TIER } from "./tiers";

export type BossFirstKillKind = "miniBoss" | "bigBoss";

export interface BossFirstKillCredits {
  miniBossTiers: Array<number>;
  bigBossTiers: Array<number>;
}

export function createDefaultBossFirstKillCredits(): BossFirstKillCredits {
  return { miniBossTiers: [], bigBossTiers: [] };
}

export function cloneBossFirstKillCredits(flags: BossFirstKillCredits): BossFirstKillCredits {
  return {
    miniBossTiers: [...flags.miniBossTiers],
    bigBossTiers: [...flags.bigBossTiers],
  };
}

export function clampCreditTier(tier: number): number | undefined {
  if (!Number.isFinite(tier)) {
    return undefined;
  }
  const value = Math.floor(tier);
  if (value < MIN_DIFFICULTY_TIER || value > MAX_DIFFICULTY_TIER) {
    return undefined;
  }
  return value;
}

export function normalizeBossFirstKillTiers(value: unknown): Array<number> {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<number>();
  const tiers: Array<number> = [];
  for (const entry of value) {
    const tier = typeof entry === "number" ? clampCreditTier(entry) : undefined;
    if (tier === undefined || seen.has(tier)) {
      continue;
    }
    seen.add(tier);
    tiers.push(tier);
  }
  tiers.sort((a, b) => a - b);
  return tiers;
}

export function claimBossFirstKillCredit(
  flags: BossFirstKillCredits,
  kind: BossFirstKillKind,
  tier: number,
): BossFirstKillCredits {
  const next = cloneBossFirstKillCredits(flags);
  const clamped = clampCreditTier(tier);
  if (clamped === undefined) {
    return next;
  }
  const list = kind === "miniBoss" ? next.miniBossTiers : next.bigBossTiers;
  if (!list.includes(clamped)) {
    list.push(clamped);
    list.sort((a, b) => a - b);
  }
  return next;
}

export function hasBossFirstKillCredit(
  flags: BossFirstKillCredits,
  kind: BossFirstKillKind,
  tier: number,
): boolean {
  const clamped = clampCreditTier(tier);
  if (clamped === undefined) {
    return false;
  }
  const list = kind === "miniBoss" ? flags.miniBossTiers : flags.bigBossTiers;
  return list.includes(clamped);
}

/** Montant d'un drop de Crédit. */
export const CREDIT_DROP_AMOUNT = 1;

/** Chance qu'une Élite lâche 1 Crédit. */
export const ELITE_CREDIT_DROP_CHANCE = 0.3;

/** Taux standard Mini-boss / Gros Boss après le premier kill du palier. */
export const BOSS_CREDIT_STANDARD_CHANCE = 0.3;

export const CREDIT_RADIUS = 7;
export const CREDIT_COLOR = 0x2e_c4_b6;
export const CREDIT_CORE_COLOR = 0xc8_ff_f4;
export const CREDIT_EDGE_COLOR = 0x7e_f0_e4;

/** Angle de drop, distinct des Scraps (0), Nanoréparation (π) et perks (π/2). */
export const CREDIT_DROP_ANGLE = -Math.PI / 2;
export const CREDIT_PLACE_ANGLE_STEP = Math.PI / 6;
export const CREDIT_PLACE_DISTANCES_PX: ReadonlyArray<number> = [16, 24, 32];
export const CREDIT_LOOT_CLEARANCE_PX = 2;

export const DEV_CREDIT_CHEAT_AMOUNT = 10;

export const MAX_CREDIT_DROPS = 80;
export const CREDIT_PILE_RADIUS_MAX = 11;
