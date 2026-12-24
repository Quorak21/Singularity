import type { UpgradeDef } from "./types";

export const UPGRADES: UpgradeDef[] = [
  {
    id: "damage-up",
    name: "Surcharge",
    description: "+20 % dégâts d'arme",
    maxStacks: 8,
  },
  {
    id: "fire-rate",
    name: "Cadence",
    description: "+15 % cadence de tir",
    maxStacks: 8,
  },
  {
    id: "move-speed",
    name: "Servos",
    description: "+12 % vitesse de déplacement",
    maxStacks: 6,
  },
  {
    id: "max-hp",
    name: "Blindage",
    description: "+20 PV max et soin équivalent",
    maxStacks: 6,
  },
  {
    id: "pickup",
    name: "Collecteur",
    description: "+25 % rayon de collecte",
    maxStacks: 5,
  },
  {
    id: "multishot",
    name: "Salve",
    description: "+1 projectile par tir",
    maxStacks: 3,
  },
  {
    id: "repair",
    name: "Nanorépar.",
    description: "Restaure 30 PV",
    maxStacks: 99,
  },
];

export const UPGRADE_CHOICE_COUNT = 3;
