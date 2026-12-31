import {
  GEM_MAGNET_FACTOR,
  GEM_MAGNET_SPEED,
  GEM_RADIUS,
  LOOT_SPREAD_PX,
} from "../data";
import { clampPointToArena } from "./arenaClamp";
import { circlesOverlap } from "./collision";
import { applyGravityToLoot } from "./gravity";
import { distSq, normalize } from "./math";
import { isClearOfObstacles, placeClearOfObstacles } from "./obstacles";
import type { GameState } from "./types";

export function lootPileRadius(baseRadius: number, maxRadius: number, value: number): number {
  const extra = Math.min(maxRadius - baseRadius, Math.log2(1 + Math.max(0, value)) * 0.28);
  return baseRadius + Math.max(0, extra);
}

export function mergeOldestLoot<T extends { x: number; y: number; value: number; radius: number }>(
  items: Array<T>,
  max: number,
  baseRadius: number,
  maxRadius: number,
): void {
  while (items.length > max) {
    const extra = items.shift();
    if (!extra) {
      return;
    }
    let target = items[0];
    if (!target) {
      items.push(extra);
      return;
    }
    let bestD2 = distSq(extra.x, extra.y, target.x, target.y);
    for (let i = 1; i < items.length; i += 1) {
      const candidate = items[i];
      if (!candidate) {
        continue;
      }
      const d2 = distSq(extra.x, extra.y, candidate.x, candidate.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        target = candidate;
      }
    }
    target.value += extra.value;
    target.radius = lootPileRadius(baseRadius, maxRadius, target.value);
  }
}

export function offsetFromGem(
  state: GameState,
  originX: number,
  originY: number,
  itemRadius: number,
  angle: number,
): { x: number; y: number } {
  const place = (heading: number): { x: number; y: number } => {
    const clamped = clampPointToArena(
      originX + Math.cos(heading) * LOOT_SPREAD_PX,
      originY + Math.sin(heading) * LOOT_SPREAD_PX,
      itemRadius,
    );
    return placeClearOfObstacles(state, clamped.x, clamped.y, itemRadius);
  };
  const minSeparation = GEM_RADIUS + itemRadius;
  const candidates = [angle, angle + Math.PI, angle + Math.PI / 2, angle - Math.PI / 2];
  for (const heading of candidates) {
    const point = place(heading);
    if (
      distSq(originX, originY, point.x, point.y) >= minSeparation * minSeparation &&
      isClearOfObstacles(state, point.x, point.y, itemRadius)
    ) {
      return point;
    }
  }
  const origin = clampPointToArena(originX, originY, itemRadius);
  return placeClearOfObstacles(state, origin.x, origin.y, itemRadius);
}

export function updateMagnetLoot<T extends { x: number; y: number; radius: number; lifeMs?: number }>(
  state: GameState,
  items: Array<T>,
  dt: number,
  pickupPad: number,
  onPickup: (item: T) => void,
  expireLifeMs?: number,
  attractByWells = false,
  magnet = true,
): Array<T> {
  const remaining: Array<T> = [];
  const magnetRadius = state.player.pickupRadius * GEM_MAGNET_FACTOR;

  for (const item of items) {
    if (expireLifeMs !== undefined) {
      item.lifeMs = (item.lifeMs ?? expireLifeMs) - dt * 1000;
      if (item.lifeMs <= 0) {
        continue;
      }
    }
    if (magnet && attractByWells) {
      applyGravityToLoot(state, item, dt);
    }
    const d2 = distSq(state.player.x, state.player.y, item.x, item.y);
    if (magnet && d2 <= magnetRadius * magnetRadius) {
      const dir = normalize(state.player.x - item.x, state.player.y - item.y);
      item.x += dir.x * GEM_MAGNET_SPEED * dt;
      item.y += dir.y * GEM_MAGNET_SPEED * dt;
    }

    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        item.x,
        item.y,
        item.radius + pickupPad,
      )
    ) {
      onPickup(item);
      continue;
    }

    remaining.push(item);
  }

  return remaining;
}
