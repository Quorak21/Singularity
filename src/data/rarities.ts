import type { RarityDef, RarityId } from "./types";

export const RARITIES: Record<RarityId, RarityDef> = {
  ordinary: {
    id: "ordinary",
    name: "Ordinaire",
    colorName: "Blanc",
    weight: 52,
    bonusCount: 1,
  },
  common: {
    id: "common",
    name: "Commun",
    colorName: "Vert",
    weight: 26,
    bonusCount: 1,
  },
  rare: {
    id: "rare",
    name: "Rare",
    colorName: "Bleu",
    weight: 13,
    bonusCount: 2,
  },
  epic: {
    id: "epic",
    name: "Épique",
    colorName: "Violet",
    weight: 7,
    bonusCount: 2,
  },
  legendary: {
    id: "legendary",
    name: "Légendaire",
    colorName: "Jaune",
    weight: 2,
    bonusCount: 3,
  },
};

export const RARITY_ORDER: Array<RarityId> = ["ordinary", "common", "rare", "epic", "legendary"];

/** Multiplicateurs de modules, documentés pour plus tard : +5 % à +25 % selon la rareté. */
export const MODULE_RARITY_MULTIPLIERS: Record<RarityId, number> = {
  ordinary: 0.05,
  common: 0.1,
  rare: 0.15,
  epic: 0.2,
  legendary: 0.25,
};
