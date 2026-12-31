import {
  BOSS_CREDIT_STANDARD_CHANCE,
  CREDIT_DROP_AMOUNT,
  CREDIT_DROP_ANGLE,
  CREDIT_PILE_RADIUS_MAX,
  CREDIT_RADIUS,
  DEV_CREDIT_CHEAT_AMOUNT,
  ELITE_CREDIT_DROP_CHANCE,
  GEM_MAGNET_FACTOR,
  GEM_MAGNET_SPEED,
  GEM_RADIUS,
  LOOT_SPREAD_PX,
  MAX_CREDIT_DROPS,
} from "../data";
import { hasBossFirstKillCredit } from "../data/credits";
import { clampPointToArena } from "./arenaClamp";
import { isBigBossEnemy } from "./boss";
import { circlesOverlap } from "./collision";
import { spawnCreditAbsorb } from "./fx";
import { applyGravityToLoot } from "./gravity";
import { nextEntityId } from "./ids";
import { distSq, normalize } from "./math";
import { isMiniBossEnemy } from "./miniboss";
import { isClearOfObstacles, placeClearOfObstacles } from "./obstacles";
import type { CreditDrop, EnemyState, GameState } from "./types";

function lootPileRadius(baseRadius: number, maxRadius: number, value: number): number {
  const extra = Math.min(maxRadius - baseRadius, Math.log2(1 + Math.max(0, value)) * 0.28);
  return baseRadius + Math.max(0, extra);
}

function mergeOldestCredits(items: Array<CreditDrop>): void {
  while (items.length > MAX_CREDIT_DROPS) {
    const extra = items.shift();
    if (!extra) {
      return;
    }
    let target = items[0];
    if (!target) {
      items.push(extra);
      return;
    }
    let best = target;
    let bestDist = distSq(extra.x, extra.y, target.x, target.y);
    for (const item of items) {
      const d2 = distSq(extra.x, extra.y, item.x, item.y);
      if (d2 < bestDist) {
        best = item;
        bestDist = d2;
      }
    }
    target = best;
    const total = target.value + extra.value;
    target.x = (target.x * target.value + extra.x * extra.value) / total;
    target.y = (target.y * target.value + extra.y * extra.value) / total;
    target.value = total;
    target.radius = lootPileRadius(CREDIT_RADIUS, CREDIT_PILE_RADIUS_MAX, total);
  }
}

function offsetFromGem(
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

function dropCreditPickup(state: GameState, enemy: EnemyState): void {
  const position = offsetFromGem(state, enemy.x, enemy.y, CREDIT_RADIUS, CREDIT_DROP_ANGLE);
  state.creditDrops.push({
    id: nextEntityId(state),
    x: position.x,
    y: position.y,
    value: CREDIT_DROP_AMOUNT,
    radius: CREDIT_RADIUS,
  });
  mergeOldestCredits(state.creditDrops);
}

function claimFirstKillIfAvailable(state: GameState, kind: "miniBoss" | "bigBoss"): boolean {
  if (state.runBossFirstKillClaimed[kind]) {
    return false;
  }
  if (hasBossFirstKillCredit(state.bossFirstKillCredits, kind, state.tier)) {
    return false;
  }
  state.runBossFirstKillClaimed[kind] = true;
  return true;
}

function rollStandardCredit(state: GameState, chance: number): boolean {
  return state.rng.next() < chance;
}

/** Drop de Crédit au kill : Élite au taux data, boss garanti au premier kill du palier. */
export function maybeDropCredit(state: GameState, enemy: EnemyState): void {
  if (isMiniBossEnemy(enemy)) {
    if (claimFirstKillIfAvailable(state, "miniBoss") || rollStandardCredit(state, BOSS_CREDIT_STANDARD_CHANCE)) {
      dropCreditPickup(state, enemy);
    }
    return;
  }
  if (isBigBossEnemy(enemy)) {
    if (claimFirstKillIfAvailable(state, "bigBoss") || rollStandardCredit(state, BOSS_CREDIT_STANDARD_CHANCE)) {
      dropCreditPickup(state, enemy);
    }
    return;
  }
  if (!enemy.isElite) {
    return;
  }
  if (rollStandardCredit(state, ELITE_CREDIT_DROP_CHANCE)) {
    dropCreditPickup(state, enemy);
  }
}

export function updateCredits(state: GameState, dt: number, magnet = true): void {
  const remaining: Array<CreditDrop> = [];
  const magnetRadius = state.player.pickupRadius * GEM_MAGNET_FACTOR;

  for (const item of state.creditDrops) {
    if (magnet) {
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
        item.radius,
      )
    ) {
      state.credits += Math.max(0, Math.floor(item.value));
      spawnCreditAbsorb(state, item.x, item.y);
      continue;
    }

    remaining.push(item);
  }

  state.creditDrops = remaining;
  mergeOldestCredits(state.creditDrops);
}

/** Ramasse les Crédits encore au sol. Idempotent : un second appel n'ajoute rien. */
export function collectGroundCredits(state: GameState): void {
  for (const drop of state.creditDrops) {
    state.credits += Math.max(0, Math.floor(drop.value));
  }
  state.creditDrops = [];
}

export function addDevCredits(state: GameState, amount = DEV_CREDIT_CHEAT_AMOUNT): boolean {
  if (state.status !== "playing" && state.status !== "paused") {
    return false;
  }
  state.credits += Math.max(0, Math.floor(amount));
  return true;
}
