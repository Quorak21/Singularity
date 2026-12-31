import type { ArenaDef } from "./types";

export const ARENA: ArenaDef = {
  background: 0x07_09_0d,
  gridMinor: 0x12_34_3c,
  gridMajor: 0x1f_6f_78,
  gridSize: 64,
  majorEvery: 4,
  halfWidth: 1400,
  halfHeight: 1400,
};

export const MAX_ENEMIES = 220;
export const CONTACT_COOLDOWN_MS = 650;
export const CONTACT_SEPARATION = 0.85;
/** Écart minimal entre coffres, Tours radio et Terminaux de défi. */
export const MAP_STRUCTURE_CLEARANCE = 96;
