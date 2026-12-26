import type { ObstacleKind, ObstacleSlotDef } from "./types";

/** Zone de départ dégagée autour de (0, 0). */
export const OBSTACLE_SPAWN_CLEAR_RADIUS = 260;

/** Couloir minimal entre obstacles, et entre un obstacle et le mur d'arène. */
export const OBSTACLE_MIN_GAP = 180;
export const OBSTACLE_WALL_MARGIN = 180;

export const OBSTACLE_COUNT_MIN = 12;
export const OBSTACLE_COUNT_MAX = 18;

export const OBSTACLE_BODY_COLOR = 0x2c_34_3a;
export const OBSTACLE_FRAME_COLOR = 0x6d_7c_84;
export const OBSTACLE_BEVEL_COLOR = 0x4a_58_60;
export const OBSTACLE_MARK_AMBER = 0xc4_8a_3a;
export const OBSTACLE_MARK_CYAN = 0x3a_a8_b4;

/**
 * Layout curé lisible en greybox. Une légère variation seedée est appliquée
 * à la génération, sans casser la zone de départ ni les couloirs.
 */
export const OBSTACLE_LAYOUT: ReadonlyArray<ObstacleSlotDef> = [
  { id: "pilier-ne", kind: "pillar", x: 460, y: 460, halfWidth: 22, halfHeight: 22, jitter: 6 },
  { id: "pilier-no", kind: "pillar", x: -460, y: 460, halfWidth: 22, halfHeight: 22, jitter: 6 },
  { id: "pilier-se", kind: "pillar", x: 460, y: -460, halfWidth: 22, halfHeight: 22, jitter: 6 },
  { id: "pilier-so", kind: "pillar", x: -460, y: -460, halfWidth: 22, halfHeight: 22, jitter: 6 },
  { id: "bloc-est-n", kind: "block", x: 820, y: 160, halfWidth: 40, halfHeight: 26, jitter: 6 },
  { id: "bloc-ouest-n", kind: "block", x: -820, y: 160, halfWidth: 40, halfHeight: 26, jitter: 6 },
  { id: "bloc-est-s", kind: "block", x: 820, y: -160, halfWidth: 40, halfHeight: 26, jitter: 6 },
  { id: "bloc-ouest-s", kind: "block", x: -820, y: -160, halfWidth: 40, halfHeight: 26, jitter: 6 },
  { id: "muret-nord-e", kind: "wall", x: 180, y: 920, halfWidth: 72, halfHeight: 16, jitter: 6 },
  { id: "muret-nord-o", kind: "wall", x: -180, y: 920, halfWidth: 72, halfHeight: 16, jitter: 6 },
  { id: "muret-sud-e", kind: "wall", x: 180, y: -920, halfWidth: 72, halfHeight: 16, jitter: 6 },
  { id: "muret-sud-o", kind: "wall", x: -180, y: -920, halfWidth: 72, halfHeight: 16, jitter: 6 },
  { id: "bloc-ne", kind: "block", x: 1120, y: 700, halfWidth: 32, halfHeight: 24, jitter: 5 },
  { id: "bloc-no", kind: "block", x: -1120, y: 700, halfWidth: 32, halfHeight: 24, jitter: 5 },
  { id: "bloc-se", kind: "block", x: 1120, y: -700, halfWidth: 32, halfHeight: 24, jitter: 5 },
  { id: "bloc-so", kind: "block", x: -1120, y: -700, halfWidth: 32, halfHeight: 24, jitter: 5 },
];

export function isObstacleKind(value: string): value is ObstacleKind {
  return value === "block" || value === "pillar" || value === "wall";
}
