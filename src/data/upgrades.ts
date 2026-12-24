import type { UpgradeDef } from "./types";
import { SECOND_WEAPON_ID, WEAPONS } from "./weapons";

export const UPGRADES: Array<UpgradeDef> = [
  {
    id: "damage-up",
    name: "Surcharge",
    description: "+20 % dégâts d'arme",
    maxStacks: 8,
    kind: "stat",
    weaponId: "",
  },
  {
    id: "fire-rate",
    name: "Cadence",
    description: "+15 % cadence de tir",
    maxStacks: 8,
    kind: "stat",
    weaponId: "",
  },
  {
    id: "move-speed",
    name: "Servos",
    description: "+12 % vitesse de déplacement",
    maxStacks: 6,
    kind: "stat",
    weaponId: "",
  },
  {
    id: "max-hp",
    name: "Blindage",
    description: "+20 PV max et soin équivalent",
    maxStacks: 6,
    kind: "stat",
    weaponId: "",
  },
  {
    id: "pickup",
    name: "Collecteur",
    description: "+25 % rayon de collecte",
    maxStacks: 5,
    kind: "stat",
    weaponId: "",
  },
  {
    id: "multishot",
    name: "Salve",
    description: "+1 projectile ou +1 rebond",
    maxStacks: 3,
    kind: "stat",
    weaponId: "",
  },
];

const tesla = WEAPONS[SECOND_WEAPON_ID];

export const WEAPON_EQUIP_OFFERS: Array<UpgradeDef> = tesla
  ? [
      {
        id: `equip-${tesla.id}`,
        name: tesla.name,
        description: "Nouvelle arme — éclair instantané qui rebondit de proche en proche.",
        maxStacks: 1,
        kind: "weapon",
        weaponId: tesla.id,
      },
    ]
  : [];

export const UPGRADE_CHOICE_COUNT = 3;
