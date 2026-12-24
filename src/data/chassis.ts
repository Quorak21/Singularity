import type { ChassisDef } from "./types";

export const CHASSIS: Record<string, ChassisDef> = {
  prototype: {
    id: "prototype",
    name: "Châssis Prototype",
    maxHp: 100,
    moveSpeed: 190,
    radius: 14,
    pickupRadius: 52,
    color: 0x3e_e0_ff,
    accent: 0xe8_fb_ff,
  },
};

export const DEFAULT_CHASSIS_ID = "prototype";
