import type { DashDef } from "./types";

/** Dash court, nerveux : ~0,16 s, cooldown ~1,8 s, i-frames pendant toute la durée. */
export const DASH: DashDef = {
  durationMs: 160,
  cooldownMs: 1800,
  speed: 940,
  defaultDirX: 1,
  defaultDirY: 0,
  trailCount: 5,
  trailLifeMs: 140,
};
