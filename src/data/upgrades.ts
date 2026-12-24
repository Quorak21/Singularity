import type { LevelUpChoice } from "./types";
import { SECOND_WEAPON_ID, WEAPONS } from "./weapons";

const tesla = WEAPONS[SECOND_WEAPON_ID];

export const WEAPON_EQUIP_OFFERS: Array<LevelUpChoice> = tesla
  ? [
      {
        id: `equip-${tesla.id}`,
        kind: "weapon",
        name: tesla.name,
        description: "Éclair instantané qui rebondit de proche en proche.",
        pieceKind: "weapon",
        pieceId: tesla.id,
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      },
    ]
  : [];

export const UPGRADE_CHOICE_COUNT = 3;
