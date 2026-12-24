import type { LevelUpChoice } from "./types";
import { WEAPON_SELECT_ORDER, WEAPONS } from "./weapons";

const WEAPON_OFFER_COPY: Record<string, string> = {
  pulse: "Tir automatique vers l'ennemi le plus proche.",
  teslaArc: "Éclair instantané qui rebondit de proche en proche.",
  orbitalDrones: "Drones en orbite, dégâts au contact.",
};

export const WEAPON_EQUIP_OFFERS: Array<LevelUpChoice> = WEAPON_SELECT_ORDER.flatMap((weaponId) => {
  const weapon = WEAPONS[weaponId];
  if (!weapon) {
    return [];
  }
  return [
    {
      id: `equip-${weapon.id}`,
      kind: "weapon" as const,
      name: weapon.name,
      description: WEAPON_OFFER_COPY[weapon.id] ?? weapon.name,
      pieceKind: "weapon" as const,
      pieceId: weapon.id,
      rarity: "none" as const,
      fromLevel: 0,
      toLevel: 1,
      effects: [],
    },
  ];
});

export const UPGRADE_CHOICE_COUNT = 3;
