import type { ChassisDef } from "./types";

export const CHASSIS: Record<string, ChassisDef> = {
  prototype: {
    id: "prototype",
    name: "Châssis Prototype",
    maxHp: 100,
    moveSpeed: 190,
    radius: 14,
    pickupRadius: 52,
    color: 0x3ee0ff,
    accent: 0xe8fbff,
  },
};

export const DEFAULT_CHASSIS_ID = "prototype";
