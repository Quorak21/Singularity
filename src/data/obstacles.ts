import type { ObstacleKind, ObstacleSlotDef } from "./types";

/** Zone de départ dégagée autour de (0, 0). */
export const OBSTACLE_SPAWN_CLEAR_RADIUS = 260;

/** Couloir minimal entre obstacles, et entre un obstacle et le mur d'arène. */
export const OBSTACLE_MIN_GAP = 160;
export const OBSTACLE_WALL_MARGIN = 160;

export const OBSTACLE_COUNT_MIN = 22;
export const OBSTACLE_COUNT_MAX = 28;

export const OBSTACLE_BODY_COLOR = 0x2a_33_3a;
export const OBSTACLE_FRAME_COLOR = 0x8a_9a_a4;
export const OBSTACLE_BEVEL_COLOR = 0x5a_6a_74;
export const OBSTACLE_SHADOW_COLOR = 0x05_07_0a;
export const OBSTACLE_MARK_AMBER = 0xc4_8a_3a;
export const OBSTACLE_MARK_CYAN = 0x3a_a8_b4;
export const OBSTACLE_STRIPE_COLOR = 0xb8_8a_3e;

/**
 * Layout curé plus massif : piliers, murs industriels, conteneurs et bunkers.
 * Une légère variation seedée est appliquée sans casser la zone de départ ni les couloirs.
 */
export const OBSTACLE_LAYOUT: ReadonlyArray<ObstacleSlotDef> = [
  { id: "pilier-ne", kind: "pillar", x: 420, y: 420, halfWidth: 22, halfHeight: 22, jitter: 5 },
  { id: "pilier-no", kind: "pillar", x: -420, y: 420, halfWidth: 22, halfHeight: 22, jitter: 5 },
  { id: "pilier-se", kind: "pillar", x: 420, y: -420, halfWidth: 22, halfHeight: 22, jitter: 5 },
  { id: "pilier-so", kind: "pillar", x: -420, y: -420, halfWidth: 22, halfHeight: 22, jitter: 5 },
  { id: "pilier-nord", kind: "pillar", x: 0, y: 520, halfWidth: 20, halfHeight: 20, jitter: 4 },
  { id: "pilier-sud", kind: "pillar", x: 0, y: -520, halfWidth: 20, halfHeight: 20, jitter: 4 },
  { id: "mur-nord-e", kind: "wall", x: 280, y: 780, halfWidth: 100, halfHeight: 22, jitter: 5 },
  { id: "mur-nord-o", kind: "wall", x: -280, y: 780, halfWidth: 100, halfHeight: 22, jitter: 5 },
  { id: "mur-sud-e", kind: "wall", x: 280, y: -780, halfWidth: 100, halfHeight: 22, jitter: 5 },
  { id: "mur-sud-o", kind: "wall", x: -280, y: -780, halfWidth: 100, halfHeight: 22, jitter: 5 },
  { id: "mur-est-n", kind: "wall", x: 780, y: 280, halfWidth: 22, halfHeight: 100, jitter: 5 },
  { id: "mur-est-s", kind: "wall", x: 780, y: -280, halfWidth: 22, halfHeight: 100, jitter: 5 },
  { id: "mur-ouest-n", kind: "wall", x: -780, y: 280, halfWidth: 22, halfHeight: 100, jitter: 5 },
  { id: "mur-ouest-s", kind: "wall", x: -780, y: -280, halfWidth: 22, halfHeight: 100, jitter: 5 },
  { id: "bunker-ne", kind: "block", x: 620, y: 620, halfWidth: 46, halfHeight: 46, jitter: 5 },
  { id: "bunker-no", kind: "block", x: -620, y: 620, halfWidth: 46, halfHeight: 46, jitter: 5 },
  { id: "bunker-se", kind: "block", x: 620, y: -620, halfWidth: 46, halfHeight: 46, jitter: 5 },
  { id: "bunker-so", kind: "block", x: -620, y: -620, halfWidth: 46, halfHeight: 46, jitter: 5 },
  { id: "conteneur-est-n", kind: "block", x: 1040, y: 480, halfWidth: 56, halfHeight: 34, jitter: 4 },
  { id: "conteneur-ouest-n", kind: "block", x: -1040, y: 480, halfWidth: 56, halfHeight: 34, jitter: 4 },
  { id: "conteneur-est-s", kind: "block", x: 1040, y: -480, halfWidth: 56, halfHeight: 34, jitter: 4 },
  { id: "conteneur-ouest-s", kind: "block", x: -1040, y: -480, halfWidth: 56, halfHeight: 34, jitter: 4 },
  { id: "bunker-ext-ne", kind: "block", x: 1080, y: 980, halfWidth: 40, halfHeight: 40, jitter: 4 },
  { id: "bunker-ext-no", kind: "block", x: -1080, y: 980, halfWidth: 40, halfHeight: 40, jitter: 4 },
  { id: "bunker-ext-se", kind: "block", x: 1080, y: -980, halfWidth: 40, halfHeight: 40, jitter: 4 },
  { id: "bunker-ext-so", kind: "block", x: -1080, y: -980, halfWidth: 40, halfHeight: 40, jitter: 4 },
];

export function isObstacleKind(value: string): value is ObstacleKind {
  return value === "block" || value === "pillar" || value === "wall";
}
