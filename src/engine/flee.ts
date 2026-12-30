import {
  ARENA,
  CHALLENGE_GOLDEN_OBSTACLE_SENSE,
  CHALLENGE_GOLDEN_SPEED_RATIO,
  CHALLENGE_GOLDEN_STUCK_MOVE_PX,
  CHALLENGE_GOLDEN_STUCK_MS,
  CHALLENGE_GOLDEN_WALL_SENSE,
} from "../data";
import { closestPointOnAabb } from "./collision";
import { normalize } from "./math";
import { obstacleAabb } from "./obstacles";
import type { EnemyState, GameState } from "./types";

export function goldenFleeSpeed(state: GameState): number {
  return Math.max(0, state.player.moveSpeed) * CHALLENGE_GOLDEN_SPEED_RATIO;
}

function arenaLimits(radius: number): { maxX: number; maxY: number } {
  return {
    maxX: Math.max(0, ARENA.halfWidth - radius),
    maxY: Math.max(0, ARENA.halfHeight - radius),
  };
}

function wallClearance(enemy: EnemyState): { x: number; y: number; min: number } {
  const limit = arenaLimits(enemy.radius);
  const left = enemy.x + limit.maxX;
  const right = limit.maxX - enemy.x;
  const top = enemy.y + limit.maxY;
  const bottom = limit.maxY - enemy.y;
  return {
    x: Math.min(left, right),
    y: Math.min(top, bottom),
    min: Math.min(left, right, top, bottom),
  };
}

function nearestObstaclePush(
  state: GameState,
  enemy: EnemyState,
): { x: number; y: number; dist: number } | null {
  let best: { x: number; y: number; dist: number } | null = null;
  for (const obstacle of state.obstacles) {
    const box = obstacleAabb(obstacle);
    const closest = closestPointOnAabb(enemy.x, enemy.y, box.minX, box.minY, box.maxX, box.maxY);
    const dx = enemy.x - closest.x;
    const dy = enemy.y - closest.y;
    const dist = Math.hypot(dx, dy);
    if (!best || dist < best.dist) {
      const dir = dist > 1e-6 ? { x: dx / dist, y: dy / dist } : { x: 1, y: 0 };
      best = { x: dir.x, y: dir.y, dist };
    }
  }
  return best;
}

function blend(ax: number, ay: number, bx: number, by: number, weightB: number): { x: number; y: number } {
  const w = Math.max(0, Math.min(1, weightB));
  return normalize(ax * (1 - w) + bx * w, ay * (1 - w) + by * w);
}

function tangentialEscape(enemy: EnemyState, fleeX: number, fleeY: number): {
  x: number;
  y: number;
} {
  const t1 = { x: -fleeY, y: fleeX };
  const t2 = { x: fleeY, y: -fleeX };
  const limit = arenaLimits(enemy.radius);
  const score = (dir: { x: number; y: number }): number => {
    const nx = enemy.x + dir.x * 48;
    const ny = enemy.y + dir.y * 48;
    const wall =
      Math.min(limit.maxX - Math.abs(nx), limit.maxY - Math.abs(ny));
    const towardCenter = -(nx * enemy.x + ny * enemy.y);
    return wall * 2 + towardCenter * 0.01;
  };
  return score(t1) >= score(t2) ? t1 : t2;
}

export function fleeDirection(state: GameState, enemy: EnemyState): { x: number; y: number } {
  let flee = normalize(enemy.x - state.player.x, enemy.y - state.player.y);
  if (flee.x === 0 && flee.y === 0) {
    flee = { x: 1, y: 0 };
  }

  if (enemy.fleeStuckMs >= CHALLENGE_GOLDEN_STUCK_MS) {
    return tangentialEscape(enemy, flee.x, flee.y);
  }

  const walls = wallClearance(enemy);
  if (walls.min < CHALLENGE_GOLDEN_WALL_SENSE) {
    const center = normalize(-enemy.x, -enemy.y);
    const weight = 1 - walls.min / CHALLENGE_GOLDEN_WALL_SENSE;
    flee = blend(flee.x, flee.y, center.x, center.y, 0.35 + weight * 0.55);
  }

  const obstacle = nearestObstaclePush(state, enemy);
  if (obstacle && obstacle.dist < enemy.radius + CHALLENGE_GOLDEN_OBSTACLE_SENSE) {
    const weight =
      1 - Math.max(0, obstacle.dist - enemy.radius) / CHALLENGE_GOLDEN_OBSTACLE_SENSE;
    flee = blend(flee.x, flee.y, obstacle.x, obstacle.y, 0.4 + weight * 0.5);
    const slideA = { x: -obstacle.y, y: obstacle.x };
    const slideB = { x: obstacle.y, y: -obstacle.x };
    const slide =
      slideA.x * flee.x + slideA.y * flee.y >= slideB.x * flee.x + slideB.y * flee.y
        ? slideA
        : slideB;
    flee = blend(flee.x, flee.y, slide.x, slide.y, 0.45);
  }

  if (flee.x === 0 && flee.y === 0) {
    return { x: 1, y: 0 };
  }
  return flee;
}

export function noteFleeProgress(
  enemy: EnemyState,
  prevX: number,
  prevY: number,
  dt: number,
): void {
  const moved = Math.hypot(enemy.x - prevX, enemy.y - prevY);
  if (moved < CHALLENGE_GOLDEN_STUCK_MOVE_PX * dt) {
    enemy.fleeStuckMs += dt * 1000;
    return;
  }
  enemy.fleeStuckMs = 0;
}
