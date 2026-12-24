import type { ChassisDef } from "./types";

export const CHASSIS: Record<string, ChassisDef> = {
  prototype: {
    id: "prototype",
    name: "Prototype",
    maxHp: 100,
    moveSpeed: 210,
    dashCooldownMs: 3000,
    startingWeaponId: "pulse",
    radius: 14,
    pickupRadius: 25,
    color: 0x3e_e0_ff,
    accent: 0xe8_fb_ff,
    shape: "circle",
  },
  volt: {
    id: "volt",
    name: "Volt",
    maxHp: 85,
    moveSpeed: 235,
    dashCooldownMs: 2500,
    startingWeaponId: "teslaArc",
    radius: 13,
    pickupRadius: 25,
    color: 0x00_f6_ff,
    accent: 0xf4_ff_ff,
    shape: "diamond",
  },
  bastion: {
    id: "bastion",
    name: "Bastion",
    maxHp: 135,
    moveSpeed: 190,
    dashCooldownMs: 3400,
    startingWeaponId: "orbitalDrones",
    radius: 16,
    pickupRadius: 25,
    color: 0xff_c1_4a,
    accent: 0xc5_6b_ff,
    shape: "octagon",
  },
};

export const DEFAULT_CHASSIS_ID = "prototype";
export const CHASSIS_SELECT_ORDER = ["prototype", "volt", "bastion"] as const;
