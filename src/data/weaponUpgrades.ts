import type {
  PieceUpgradePool,
  RarityUpgradeOption,
  UpgradeStatDef,
  UpgradeStatId,
} from "./types";

export const UPGRADE_STATS: Record<UpgradeStatId, UpgradeStatDef> = {
  damage: { id: "damage", label: "dégâts", mode: "flat" },
  fireRate: { id: "fireRate", label: "cadence", mode: "percent" },
  range: { id: "range", label: "portée", mode: "flat" },
  projectileSpeed: { id: "projectileSpeed", label: "vitesse projectile", mode: "flat" },
  bounceRange: { id: "bounceRange", label: "portée de rebond", mode: "flat" },
  burst: { id: "burst", label: "projectile", mode: "flat" },
  pierce: { id: "pierce", label: "pénétration", mode: "flat" },
  bounceCount: { id: "bounceCount", label: "rebond", mode: "flat" },
  chainCount: { id: "chainCount", label: "chaîne", mode: "flat" },
  orbitRadius: { id: "orbitRadius", label: "rayon d'orbite", mode: "flat" },
  rotationSpeed: { id: "rotationSpeed", label: "vitesse rotation", mode: "percent" },
  droneCount: { id: "droneCount", label: "drone", mode: "flat" },
  droneSize: { id: "droneSize", label: "taille", mode: "flat" },
};

function option(stat: UpgradeStatId, amount: number): RarityUpgradeOption {
  return { stat, amount, mode: UPGRADE_STATS[stat].mode };
}

export const WEAPON_UPGRADE_POOLS: Record<string, PieceUpgradePool> = {
  pulse: {
    pieceKind: "weapon",
    pieceId: "pulse",
    byRarity: {
      ordinary: [option("damage", 3)],
      common: [option("damage", 4), option("range", 40), option("projectileSpeed", 45), option("fireRate", 0.08)],
      rare: [
        option("damage", 6),
        option("range", 50),
        option("projectileSpeed", 60),
        option("fireRate", 0.1),
        option("burst", 1),
      ],
      epic: [
        option("damage", 8),
        option("range", 80),
        option("projectileSpeed", 85),
        option("fireRate", 0.15),
        option("burst", 1),
        option("pierce", 1),
      ],
      legendary: [
        option("damage", 12),
        option("range", 100),
        option("projectileSpeed", 110),
        option("fireRate", 0.18),
        option("burst", 2),
        option("pierce", 1),
      ],
    },
  },
  teslaArc: {
    pieceKind: "weapon",
    pieceId: "teslaArc",
    byRarity: {
      ordinary: [option("damage", 3)],
      common: [option("damage", 4), option("range", 35), option("fireRate", 0.08)],
      rare: [
        option("damage", 6),
        option("range", 40),
        option("bounceRange", 30),
        option("fireRate", 0.1),
        option("bounceCount", 1),
      ],
      epic: [
        option("damage", 8),
        option("range", 60),
        option("bounceRange", 45),
        option("fireRate", 0.15),
        option("bounceCount", 1),
        option("chainCount", 1),
      ],
      legendary: [
        option("damage", 12),
        option("range", 80),
        option("bounceRange", 60),
        option("fireRate", 0.18),
        option("bounceCount", 2),
        option("chainCount", 1),
      ],
    },
  },
  orbitalDrones: {
    pieceKind: "weapon",
    pieceId: "orbitalDrones",
    byRarity: {
      ordinary: [option("damage", 3)],
      common: [option("damage", 4), option("orbitRadius", 12), option("rotationSpeed", 0.1)],
      rare: [
        option("damage", 6),
        option("orbitRadius", 16),
        option("rotationSpeed", 0.15),
        option("droneCount", 1),
      ],
      epic: [
        option("damage", 8),
        option("orbitRadius", 22),
        option("rotationSpeed", 0.2),
        option("droneCount", 1),
        option("droneSize", 3),
      ],
      legendary: [
        option("damage", 12),
        option("orbitRadius", 28),
        option("rotationSpeed", 0.25),
        option("droneCount", 2),
        option("droneSize", 4),
      ],
    },
  },
};

/** Emplacement réservé : les modules réutiliseront le même modèle de pool plus tard. */
export const MODULE_UPGRADE_POOLS: Record<string, PieceUpgradePool> = {};

export function formatUpgradeEffect(stat: UpgradeStatId, amount: number, mode: "percent" | "flat"): string {
  if (mode === "percent") {
    return `+${Math.round(amount * 100)} % ${UPGRADE_STATS[stat].label}`;
  }
  if (stat === "burst") {
    return `+${amount} projectile${amount > 1 ? "s" : ""}`;
  }
  if (stat === "pierce") {
    return `+${amount} pénétration`;
  }
  if (stat === "bounceCount") {
    return `+${amount} rebond${amount > 1 ? "s" : ""}`;
  }
  if (stat === "chainCount") {
    return `+${amount} chaîne${amount > 1 ? "s" : ""}`;
  }
  if (stat === "droneCount") {
    return `+${amount} drone${amount > 1 ? "s" : ""}`;
  }
  if (stat === "droneSize") {
    return `+${amount} taille`;
  }
  return `+${amount} ${UPGRADE_STATS[stat].label}`;
}
