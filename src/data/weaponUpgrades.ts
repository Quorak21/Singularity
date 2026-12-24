import type { PieceUpgradePool, UpgradeStatDef, UpgradeStatId } from "./types";

export const UPGRADE_STATS: Record<UpgradeStatId, UpgradeStatDef> = {
  damage: { id: "damage", label: "dégâts", mode: "percent", baseAmount: 0.12 },
  fireRate: { id: "fireRate", label: "cadence", mode: "percent", baseAmount: 0.1 },
  range: { id: "range", label: "portée", mode: "percent", baseAmount: 0.08 },
  bounceRange: { id: "bounceRange", label: "portée de rebond", mode: "percent", baseAmount: 0.1 },
  burst: { id: "burst", label: "projectile en rafale", mode: "flat", baseAmount: 1 },
  pierce: { id: "pierce", label: "pénétration", mode: "flat", baseAmount: 1 },
  bounceCount: { id: "bounceCount", label: "rebond", mode: "flat", baseAmount: 1 },
};

export const WEAPON_UPGRADE_POOLS: Record<string, PieceUpgradePool> = {
  pulse: {
    pieceKind: "weapon",
    pieceId: "pulse",
    coreStats: ["damage", "fireRate", "range"],
    extraStats: ["burst", "pierce"],
  },
  teslaArc: {
    pieceKind: "weapon",
    pieceId: "teslaArc",
    coreStats: ["damage", "fireRate", "bounceRange"],
    extraStats: ["bounceCount"],
  },
};

/** Emplacement réservé : les modules réutiliseront le même modèle de pool plus tard. */
export const MODULE_UPGRADE_POOLS: Record<string, PieceUpgradePool> = {};

export function formatUpgradeEffect(stat: UpgradeStatId, amount: number, mode: "percent" | "flat"): string {
  const label = UPGRADE_STATS[stat].label;
  if (mode === "percent") {
    return `+${Math.round(amount * 100)} % ${label}`;
  }
  if (stat === "burst") {
    return `+${amount} projectile${amount > 1 ? "s" : ""} en rafale`;
  }
  if (stat === "pierce") {
    return `+${amount} pénétration`;
  }
  if (stat === "bounceCount") {
    return `+${amount} rebond${amount > 1 ? "s" : ""}`;
  }
  return `+${amount} ${label}`;
}
