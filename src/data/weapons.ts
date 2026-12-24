import type { WeaponDef } from "./types";

export const WEAPONS: Record<string, WeaponDef> = {
  pulse: {
    id: "pulse",
    name: "Impulsion",
    damage: 14,
    fireRate: 2.4,
    projectileSpeed: 460,
    projectileRadius: 4,
    projectileLifetime: 1.15,
    range: 540,
    color: 0xff_c1_4a,
  },
};

export const DEFAULT_WEAPON_ID = "pulse";
