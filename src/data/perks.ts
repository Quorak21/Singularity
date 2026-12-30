export type PerkId = "surchargeMoteur" | "cadenceMax" | "bouclier";

export interface PerkDef {
  id: PerkId;
  name: string;
  durationMs: number;
  color: number;
  coreColor: number;
  ribbonColor: number;
}

export const PERK_IDS: ReadonlyArray<PerkId> = ["surchargeMoteur", "cadenceMax", "bouclier"];

export const PERKS: Record<PerkId, PerkDef> = {
  surchargeMoteur: {
    id: "surchargeMoteur",
    name: "Surcharge moteur",
    durationMs: 10_000,
    color: 0x2e_f0_c8,
    coreColor: 0xd8_ff_f4,
    ribbonColor: 0x14_8a_78,
  },
  cadenceMax: {
    id: "cadenceMax",
    name: "Cadence max",
    durationMs: 10_000,
    color: 0xff_b0_3a,
    coreColor: 0xff_f0_c8,
    ribbonColor: 0xb8_62_12,
  },
  bouclier: {
    id: "bouclier",
    name: "Bouclier",
    durationMs: 12_000,
    color: 0x6a_b4_ff,
    coreColor: 0xe4_f2_ff,
    ribbonColor: 0x2a_5e_b8,
  },
};

/** Chances de drop au kill. Les Élites et les boss ont un taux plus élevé. */
export const PERK_DROP_CHANCE = 0.012;
export const PERK_ELITE_DROP_CHANCE = 0.08;
export const PERK_MINI_BOSS_DROP_CHANCE = 0.34;
export const PERK_BIG_BOSS_DROP_CHANCE = 0.42;

export const PERK_DROP_COOLDOWN_MS = 7000;
export const MAX_GROUND_PERKS = 3;
export const PERK_LIFE_MS = 30_000;
export const PERK_FADE_MS = 5000;
export const PERK_RADIUS = 22;
export const PERK_PICKUP_PAD = 2;
export const PERK_DROP_SPREAD_PX = 38;
export const PERK_DROP_ANGLE = Math.PI / 2;
export const PERK_LOOT_CLEARANCE_PX = 10;
export const PERK_DEV_SPAWN_DIST = 92;
export const PERK_TOAST_LIFE_MS = 1400;

export const PERK_SPEED_BONUS = 0.4;
export const PERK_CADENCE_BONUS = 0.5;
export const PERK_SHIELD_HP_RATIO = 0.3;

export const PERK_SHIELD_BUBBLE_COLOR = 0x8e_c8_ff;
export const PERK_SHIELD_BUBBLE_CORE = 0xd8_ee_ff;

export function perkDef(id: PerkId): PerkDef {
  return PERKS[id];
}

export function isPerkId(value: string): value is PerkId {
  return value === "surchargeMoteur" || value === "cadenceMax" || value === "bouclier";
}

export function perkDropChance(isElite: boolean, isMiniBoss: boolean, isBigBoss: boolean): number {
  if (isBigBoss) {
    return PERK_BIG_BOSS_DROP_CHANCE;
  }
  if (isMiniBoss) {
    return PERK_MINI_BOSS_DROP_CHANCE;
  }
  if (isElite) {
    return PERK_ELITE_DROP_CHANCE;
  }
  return PERK_DROP_CHANCE;
}

export function perkShieldHp(maxHp: number): number {
  return Math.max(1, maxHp * PERK_SHIELD_HP_RATIO);
}

export function perkGroundFade(lifeMs: number): number {
  if (lifeMs >= PERK_FADE_MS) {
    return 1;
  }
  if (lifeMs <= 0) {
    return 0;
  }
  return lifeMs / PERK_FADE_MS;
}

export function perkTimerRingRatio(lifeMs: number): number {
  if (lifeMs >= PERK_FADE_MS) {
    return 1;
  }
  if (lifeMs <= 0) {
    return 0;
  }
  return lifeMs / PERK_FADE_MS;
}

export function formatPerkPickupToast(id: PerkId): string {
  return perkDef(id).name;
}

export function formatPerkHudTime(remainingMs: number): string {
  return `${Math.max(0, remainingMs / 1000).toFixed(1)} s`;
}

export function nextPerkId(current: PerkId | null): PerkId {
  if (current === null) {
    return PERK_IDS[0] ?? "surchargeMoteur";
  }
  const index = PERK_IDS.indexOf(current);
  const next = PERK_IDS[(index + 1) % PERK_IDS.length];
  return next ?? "surchargeMoteur";
}
