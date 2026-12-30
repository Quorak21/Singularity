import {
  ARENA,
  OBSTACLE_LAYOUT,
  OBSTACLE_MIN_GAP,
  OBSTACLE_SPAWN_CLEAR_RADIUS,
  OBSTACLE_WALL_MARGIN,
} from "../data";
import type { ObstacleKind, ObstacleSlotDef } from "../data/types";
import { circleHitsAabb, closestPointOnAabb, segmentAabbEntryT } from "./collision";
import { nextEntityId } from "./ids";
import type { GameState, ObstacleState } from "./types";
import type { Rng } from "./rng";

const RESOLVE_ITERATIONS = 4;
const SKIN = 0.01;

export interface ObstacleAabb {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function obstacleAabb(obstacle: {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}): ObstacleAabb {
  return {
    minX: obstacle.x - obstacle.halfWidth,
    minY: obstacle.y - obstacle.halfHeight,
    maxX: obstacle.x + obstacle.halfWidth,
    maxY: obstacle.y + obstacle.halfHeight,
  };
}

export function aabbGap(
  a: { x: number; y: number; halfWidth: number; halfHeight: number },
  b: { x: number; y: number; halfWidth: number; halfHeight: number },
): number {
  const boxA = obstacleAabb(a);
  const boxB = obstacleAabb(b);
  const dx = Math.max(0, Math.max(boxA.minX - boxB.maxX, boxB.minX - boxA.maxX));
  const dy = Math.max(0, Math.max(boxA.minY - boxB.maxY, boxB.minY - boxA.maxY));
  if (dx === 0 && dy === 0) {
    return 0;
  }
  if (dx === 0) {
    return dy;
  }
  if (dy === 0) {
    return dx;
  }
  return Math.hypot(dx, dy);
}

export function obstacleClearsOrigin(obstacle: {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}): boolean {
  const box = obstacleAabb(obstacle);
  const closest = closestPointOnAabb(0, 0, box.minX, box.minY, box.maxX, box.maxY);
  return Math.hypot(closest.x, closest.y) >= OBSTACLE_SPAWN_CLEAR_RADIUS;
}

export function obstacleInsideWallMargin(obstacle: {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}): boolean {
  const maxX = ARENA.halfWidth - OBSTACLE_WALL_MARGIN;
  const maxY = ARENA.halfHeight - OBSTACLE_WALL_MARGIN;
  return (
    obstacle.x - obstacle.halfWidth >= -maxX &&
    obstacle.x + obstacle.halfWidth <= maxX &&
    obstacle.y - obstacle.halfHeight >= -maxY &&
    obstacle.y + obstacle.halfHeight <= maxY
  );
}

export function circleHitsObstacle(
  x: number,
  y: number,
  radius: number,
  obstacle: ObstacleState,
): boolean {
  const box = obstacleAabb(obstacle);
  return circleHitsAabb(x, y, radius, box.minX, box.minY, box.maxX, box.maxY);
}

export function circleHitsAnyObstacle(
  obstacles: ReadonlyArray<ObstacleState>,
  x: number,
  y: number,
  radius: number,
): boolean {
  for (const obstacle of obstacles) {
    if (circleHitsObstacle(x, y, radius, obstacle)) {
      return true;
    }
  }
  return false;
}

export function isClearOfObstacles(
  state: GameState,
  x: number,
  y: number,
  radius: number,
): boolean {
  return !circleHitsAnyObstacle(state.obstacles, x, y, radius);
}

function slotIsValid(
  slot: { x: number; y: number; halfWidth: number; halfHeight: number },
  placed: ReadonlyArray<{ x: number; y: number; halfWidth: number; halfHeight: number }>,
): boolean {
  if (!obstacleClearsOrigin(slot) || !obstacleInsideWallMargin(slot)) {
    return false;
  }
  for (const other of placed) {
    if (aabbGap(slot, other) < OBSTACLE_MIN_GAP) {
      return false;
    }
  }
  return true;
}

function jitterSlot(slot: ObstacleSlotDef, rng: Rng): { x: number; y: number } {
  const jitter = Math.max(0, slot.jitter);
  if (jitter <= 0) {
    return { x: slot.x, y: slot.y };
  }
  return {
    x: slot.x + rng.range(-jitter, jitter),
    y: slot.y + rng.range(-jitter, jitter),
  };
}

export function generateObstacles(state: GameState): Array<ObstacleState> {
  const placed: Array<ObstacleState> = [];
  for (const slot of OBSTACLE_LAYOUT) {
    const jittered = jitterSlot(slot, state.rng);
    const candidate = {
      x: jittered.x,
      y: jittered.y,
      halfWidth: slot.halfWidth,
      halfHeight: slot.halfHeight,
    };
    const chosen = slotIsValid(candidate, placed)
      ? candidate
      : { x: slot.x, y: slot.y, halfWidth: slot.halfWidth, halfHeight: slot.halfHeight };
    if (!slotIsValid(chosen, placed)) {
      continue;
    }
    placed.push({
      id: nextEntityId(state),
      kind: slot.kind,
      x: chosen.x,
      y: chosen.y,
      halfWidth: chosen.halfWidth,
      halfHeight: chosen.halfHeight,
    });
  }
  return placed;
}

function resolveCircleAgainstAabb(
  entity: { x: number; y: number; radius: number },
  obstacle: ObstacleState,
): boolean {
  const box = obstacleAabb(obstacle);
  const radius = entity.radius;
  const inside =
    entity.x >= box.minX && entity.x <= box.maxX && entity.y >= box.minY && entity.y <= box.maxY;

  if (inside) {
    const left = entity.x - box.minX;
    const right = box.maxX - entity.x;
    const top = entity.y - box.minY;
    const bottom = box.maxY - entity.y;
    const nearest = Math.min(left, right, top, bottom);
    if (nearest === left) {
      entity.x = box.minX - radius - SKIN;
    } else if (nearest === right) {
      entity.x = box.maxX + radius + SKIN;
    } else if (nearest === top) {
      entity.y = box.minY - radius - SKIN;
    } else {
      entity.y = box.maxY + radius + SKIN;
    }
    return true;
  }

  const closest = closestPointOnAabb(entity.x, entity.y, box.minX, box.minY, box.maxX, box.maxY);
  const dx = entity.x - closest.x;
  const dy = entity.y - closest.y;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) {
    return false;
  }
  const dist = Math.sqrt(Math.max(distSq, 1e-12));
  const push = radius - dist + SKIN;
  entity.x += (dx / dist) * push;
  entity.y += (dy / dist) * push;
  return true;
}

export function resolveCircleAgainstObstacles(
  entity: { x: number; y: number; radius: number },
  obstacles: ReadonlyArray<ObstacleState>,
): boolean {
  let hit = false;
  for (let iteration = 0; iteration < RESOLVE_ITERATIONS; iteration += 1) {
    let overlapped = false;
    for (const obstacle of obstacles) {
      if (resolveCircleAgainstAabb(entity, obstacle)) {
        overlapped = true;
        hit = true;
      }
    }
    if (!overlapped) {
      break;
    }
  }
  return hit;
}

export function resolveEntityAgainstObstacles(
  state: GameState,
  entity: { x: number; y: number; radius: number },
): boolean {
  return resolveCircleAgainstObstacles(entity, state.obstacles);
}

export function placeClearOfObstacles(
  state: GameState,
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  const point = { x, y, radius };
  resolveCircleAgainstObstacles(point, state.obstacles);
  return { x: point.x, y: point.y };
}

function expandedObstacleAabb(obstacle: ObstacleState, pad: number): ObstacleAabb {
  const box = obstacleAabb(obstacle);
  const inset = Math.max(0, pad);
  return {
    minX: box.minX - inset,
    minY: box.minY - inset,
    maxX: box.maxX + inset,
    maxY: box.maxY + inset,
  };
}

/** Coupe un segment au premier obstacle rencontré. `halfWidth` épaissit le trait. */
export function clipSegmentAgainstObstacles(
  obstacles: ReadonlyArray<ObstacleState>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth = 0,
): { x: number; y: number } {
  let bestT = 1;
  for (const obstacle of obstacles) {
    const box = expandedObstacleAabb(obstacle, halfWidth);
    const t = segmentAabbEntryT(x1, y1, x2, y2, box.minX, box.minY, box.maxX, box.maxY);
    if (t !== null && t < bestT) {
      bestT = t;
    }
  }
  return {
    x: x1 + (x2 - x1) * bestT,
    y: y1 + (y2 - y1) * bestT,
  };
}

export function hasClearObstaclePath(
  obstacles: ReadonlyArray<ObstacleState>,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth = 0,
): boolean {
  for (const obstacle of obstacles) {
    const box = expandedObstacleAabb(obstacle, halfWidth);
    const t = segmentAabbEntryT(x1, y1, x2, y2, box.minX, box.minY, box.maxX, box.maxY);
    if (t !== null && t < 1) {
      return false;
    }
  }
  return true;
}

export type { ObstacleKind };
