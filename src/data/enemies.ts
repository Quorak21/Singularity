import type { EnemyDef } from "./types";

export const ENEMIES: Record<string, EnemyDef> = {
  scrapDrone: {
    id: "scrapDrone",
    name: "Drone Ferraille",
    maxHp: 28,
    moveSpeed: 72,
    contactDamage: 10,
    radius: 12,
    xp: 1,
    color: 0xff_4d_6d,
  },
};

export const DEFAULT_ENEMY_ID = "scrapDrone";
