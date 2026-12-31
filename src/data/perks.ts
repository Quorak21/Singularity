import { PERK_JOKER_DROP_WEIGHT } from "./joker";

export type PerkId = "surchargeMoteur" | "cadenceMax" | "bouclier" | "jackpot" | "joker";

export type TimedPerkId = "surchargeMoteur" | "cadenceMax" | "bouclier";

export type JackpotTierId = "petit" | "gros" | "jackpot";

export type JackpotSymbolId = "scrap" | "gear" | "chip";

export interface PerkDef {
  id: PerkId;
  name: string;
  durationMs: number;
  color: number;
  coreColor: number;
  ribbonColor: number;
}

export interface JackpotTierDef {
  id: JackpotTierId;
  name: string;
  banner: string;
  weight: number;
  chestMult: number;
  packets: number;
}

export const PERK_IDS: ReadonlyArray<PerkId> = ["surchargeMoteur", "cadenceMax", "bouclier", "jackpot", "joker"];

export const TIMED_PERK_IDS: ReadonlyArray<TimedPerkId> = ["surchargeMoteur", "cadenceMax", "bouclier"];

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
  jackpot: {
    id: "jackpot",
    name: "Jackpot",
    durationMs: 0,
    color: 0xff_d2_4a,
    coreColor: 0xff_f4_c4,
    ribbonColor: 0xc4_86_12,
  },
  joker: {
    id: "joker",
    name: "Joker",
    durationMs: 0,
    color: 0x3a_14_62,
    coreColor: 0xd8_c4_ff,
    ribbonColor: 0x6a_32_a8,
  },
};

/** Chances de drop au kill. Les Élites et les boss ont un taux plus élevé. */
export const PERK_DROP_CHANCE = 0.012;
export const PERK_ELITE_DROP_CHANCE = 0.08;
export const PERK_MINI_BOSS_DROP_CHANCE = 0.34;
export const PERK_BIG_BOSS_DROP_CHANCE = 0.42;

/** Part des drops de perk qui sont un Jackpot. Plus rare que les 3 autres. */
export const PERK_JACKPOT_DROP_WEIGHT = 0.15;

export { PERK_JOKER_DROP_WEIGHT } from "./joker";

export const PERK_DROP_COOLDOWN_MS = 7000;
export const MAX_GROUND_PERKS = 3;
export const PERK_LIFE_MS = 30_000;
export const PERK_FADE_MS = 5000;
export const PERK_RADIUS = 22;
export const JACKPOT_PERK_RADIUS = 28;
export const JOKER_DROP_RADIUS = 32;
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

export const JACKPOT_ROLL_MS = 1500;
export const JACKPOT_REEL_STOP_MS: ReadonlyArray<number> = [720, 1080, 1380];
/** Durée d'affichage du résultat après l'arrêt des rouleaux. */
export const JACKPOT_RESULT_HOLD_MS = 3000;
/** Fondu calme après le maintien du résultat. */
export const JACKPOT_RESULT_FADE_MS = 700;
export const JACKPOT_DISPLAY_MS = JACKPOT_ROLL_MS + JACKPOT_RESULT_HOLD_MS + JACKPOT_RESULT_FADE_MS;
export const JACKPOT_BANNER_MS = JACKPOT_RESULT_HOLD_MS + JACKPOT_RESULT_FADE_MS;
export const JACKPOT_TOAST_LIFE_MS = 1500;
export const JACKPOT_COIN_LIFE_MS = 920;
export const JACKPOT_COIN_GRAVITY = 980;
export const JACKPOT_SYMBOLS: ReadonlyArray<JackpotSymbolId> = ["scrap", "gear", "chip"];

export const JACKPOT_TIERS: Record<JackpotTierId, JackpotTierDef> = {
  petit: {
    id: "petit",
    name: "Petit gain",
    banner: "Petit gain",
    weight: 0.7,
    chestMult: 1,
    packets: 4,
  },
  gros: {
    id: "gros",
    name: "Gros gain",
    banner: "Gros gain",
    weight: 0.25,
    chestMult: 2.5,
    packets: 7,
  },
  jackpot: {
    id: "jackpot",
    name: "JACKPOT",
    banner: "JACKPOT !",
    weight: 0.05,
    chestMult: 5.5,
    packets: 10,
  },
};

export const JACKPOT_TIER_IDS: ReadonlyArray<JackpotTierId> = ["petit", "gros", "jackpot"];

export const JACKPOT_GOLD_COLOR = 0xff_d2_4a;
export const JACKPOT_AMBER_COLOR = 0xff_b0_3a;
export const JACKPOT_CORE_COLOR = 0xff_f4_c4;

export function perkDef(id: PerkId): PerkDef {
  return PERKS[id];
}

export function isPerkId(value: string): value is PerkId {
  return (
    value === "surchargeMoteur" ||
    value === "cadenceMax" ||
    value === "bouclier" ||
    value === "jackpot" ||
    value === "joker"
  );
}

export function isTimedPerkId(value: PerkId): value is TimedPerkId {
  return value === "surchargeMoteur" || value === "cadenceMax" || value === "bouclier";
}

export function isJackpotTierId(value: string): value is JackpotTierId {
  return value === "petit" || value === "gros" || value === "jackpot";
}

export function perkDropRadius(id: PerkId): number {
  if (id === "joker") {
    return JOKER_DROP_RADIUS;
  }
  return id === "jackpot" ? JACKPOT_PERK_RADIUS : PERK_RADIUS;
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

export function perkIdFromRoll(roll: number): PerkId {
  const clamped = Math.min(0.999999, Math.max(0, roll));
  if (clamped >= 1 - PERK_JOKER_DROP_WEIGHT) {
    return "joker";
  }
  if (clamped >= 1 - PERK_JOKER_DROP_WEIGHT - PERK_JACKPOT_DROP_WEIGHT) {
    return "jackpot";
  }
  const span = 1 - PERK_JOKER_DROP_WEIGHT - PERK_JACKPOT_DROP_WEIGHT;
  const t = span <= 0 ? 0 : clamped / span;
  const index = Math.min(TIMED_PERK_IDS.length - 1, Math.floor(t * TIMED_PERK_IDS.length));
  return TIMED_PERK_IDS[index] ?? "surchargeMoteur";
}

export function jackpotTierFromRoll(roll: number): JackpotTierId {
  const clamped = Math.min(0.999999, Math.max(0, roll));
  let cursor = 0;
  for (const id of JACKPOT_TIER_IDS) {
    cursor += JACKPOT_TIERS[id].weight;
    if (clamped < cursor) {
      return id;
    }
  }
  return "petit";
}

export function jackpotTierDef(id: JackpotTierId): JackpotTierDef {
  return JACKPOT_TIERS[id];
}

export function jackpotReelsForTier(tier: JackpotTierId, salt: number): [JackpotSymbolId, JackpotSymbolId, JackpotSymbolId] {
  const symbols = JACKPOT_SYMBOLS;
  const a = symbols[Math.abs(Math.floor(salt)) % symbols.length] ?? "chip";
  if (tier === "jackpot") {
    return ["chip", "chip", "chip"];
  }
  if (tier === "gros") {
    const other = symbols[(symbols.indexOf(a) + 1) % symbols.length] ?? "scrap";
    return [a, a, other];
  }
  const b = symbols[(symbols.indexOf(a) + 1) % symbols.length] ?? "gear";
  const c = symbols[(symbols.indexOf(a) + 2) % symbols.length] ?? "chip";
  return [a, b, c];
}

export function jackpotSymbolLabel(symbol: JackpotSymbolId): string {
  if (symbol === "scrap") {
    return "Scraps";
  }
  if (symbol === "gear") {
    return "Rouage";
  }
  return "Puce";
}

export function perkShieldHp(maxHp: number, scale = 1): number {
  return Math.max(1, maxHp * PERK_SHIELD_HP_RATIO * Math.max(1, scale));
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

export function formatJackpotScrapToast(amount: number): string {
  return `+${Math.max(0, Math.floor(amount))} Scraps`;
}

export function formatJackpotResultLine(tierBanner: string, amount: number): string {
  return `${tierBanner} · ${formatJackpotScrapToast(amount)}`;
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
