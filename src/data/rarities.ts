import type { RarityDef, RarityId } from "./types";

export const RARITIES: Record<RarityId, RarityDef> = {
  common: {
    id: "common",
    name: "Commun",
    colorName: "Blanc",
    weight: 52,
    power: 1,
    bonusCount: 1,
    allowExtraStats: false,
    flatBonus: 1,
  },
  uncommon: {
    id: "uncommon",
    name: "Inhabituel",
    colorName: "Vert",
    weight: 26,
    power: 1.4,
    bonusCount: 1,
    allowExtraStats: false,
    flatBonus: 1,
  },
  rare: {
    id: "rare",
    name: "Rare",
    colorName: "Bleu",
    weight: 13,
    power: 1.8,
    bonusCount: 2,
    allowExtraStats: true,
    flatBonus: 1,
  },
  epic: {
    id: "epic",
    name: "Épique",
    colorName: "Violet",
    weight: 7,
    power: 2.2,
    bonusCount: 2,
    allowExtraStats: true,
    flatBonus: 1,
  },
  legendary: {
    id: "legendary",
    name: "Légendaire",
    colorName: "Jaune",
    weight: 2,
    power: 2.8,
    bonusCount: 2,
    allowExtraStats: true,
    flatBonus: 2,
  },
};

export const RARITY_ORDER: Array<RarityId> = ["common", "uncommon", "rare", "epic", "legendary"];
