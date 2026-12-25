import { ARENA } from "../data";
import { clamp } from "./math";

export function clampEntityToArena(entity: { x: number; y: number; radius: number }): void {
  const maxX = Math.max(0, ARENA.halfWidth - entity.radius);
  const maxY = Math.max(0, ARENA.halfHeight - entity.radius);
  entity.x = clamp(entity.x, -maxX, maxX);
  entity.y = clamp(entity.y, -maxY, maxY);
}

export function clampPointToArena(
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  const maxX = Math.max(0, ARENA.halfWidth - radius);
  const maxY = Math.max(0, ARENA.halfHeight - radius);
  return {
    x: clamp(x, -maxX, maxX),
    y: clamp(y, -maxY, maxY),
  };
}
