import {
  BOSS_CREDIT_STANDARD_CHANCE,
  CREDIT_DROP_AMOUNT,
  CREDIT_DROP_ANGLE,
  CREDIT_LOOT_CLEARANCE_PX,
  CREDIT_PILE_RADIUS_MAX,
  CREDIT_PLACE_ANGLE_STEP,
  CREDIT_PLACE_DISTANCES_PX,
  CREDIT_RADIUS,
  DEV_CREDIT_CHEAT_AMOUNT,
  ELITE_CREDIT_DROP_CHANCE,
  MAX_CREDIT_DROPS,
} from "../data";
import { hasBossFirstKillCredit } from "../data/credits";
import { clampPointToArena } from "./arenaClamp";
import { isBigBossEnemy } from "./boss";
import { spawnCreditAbsorb } from "./fx";
import { nextEntityId } from "./ids";
import { mergeOldestLoot, updateMagnetLoot } from "./loot";
import { distSq } from "./math";
import { isMiniBossEnemy } from "./miniboss";
import { isClearOfObstacles, placeClearOfObstacles } from "./obstacles";
import type { CreditDrop, EnemyState, GameState } from "./types";

function tooCloseToLoot(
  x: number,
  y: number,
  radius: number,
  items: ReadonlyArray<{ x: number; y: number; radius: number }>,
): boolean {
  for (const item of items) {
    const minSeparation = radius + item.radius + CREDIT_LOOT_CLEARANCE_PX;
    if (distSq(x, y, item.x, item.y) < minSeparation * minSeparation) {
      return true;
    }
  }
  return false;
}

function creditSpotFree(state: GameState, x: number, y: number, radius: number): boolean {
  if (!isClearOfObstacles(state, x, y, radius)) {
    return false;
  }
  return !tooCloseToLoot(x, y, radius, state.gems) && !tooCloseToLoot(x, y, radius, state.scrapDrops);
}

function placeCreditDrop(state: GameState, originX: number, originY: number): { x: number; y: number } {
  const angleSteps = Math.round((Math.PI * 2) / CREDIT_PLACE_ANGLE_STEP);
  for (const distance of CREDIT_PLACE_DISTANCES_PX) {
    for (let step = 0; step < angleSteps; step += 1) {
      const heading = CREDIT_DROP_ANGLE + step * CREDIT_PLACE_ANGLE_STEP;
      const clamped = clampPointToArena(
        originX + Math.cos(heading) * distance,
        originY + Math.sin(heading) * distance,
        CREDIT_RADIUS,
      );
      const placed = placeClearOfObstacles(state, clamped.x, clamped.y, CREDIT_RADIUS);
      if (creditSpotFree(state, placed.x, placed.y, CREDIT_RADIUS)) {
        return placed;
      }
    }
  }
  const fallback = clampPointToArena(originX, originY, CREDIT_RADIUS);
  return placeClearOfObstacles(state, fallback.x, fallback.y, CREDIT_RADIUS);
}

function dropCreditPickup(state: GameState, enemy: EnemyState): void {
  const position = placeCreditDrop(state, enemy.x, enemy.y);
  state.creditDrops.push({
    id: nextEntityId(state),
    x: position.x,
    y: position.y,
    value: CREDIT_DROP_AMOUNT,
    radius: CREDIT_RADIUS,
  });
  mergeOldestLoot(state.creditDrops, MAX_CREDIT_DROPS, CREDIT_RADIUS, CREDIT_PILE_RADIUS_MAX);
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
  state.creditDrops = updateMagnetLoot(
    state,
    state.creditDrops,
    dt,
    0,
    (credit: CreditDrop) => {
      state.credits += Math.max(0, Math.floor(credit.value));
      spawnCreditAbsorb(state, credit.x, credit.y);
    },
    undefined,
    true,
    magnet,
  );
  mergeOldestLoot(state.creditDrops, MAX_CREDIT_DROPS, CREDIT_RADIUS, CREDIT_PILE_RADIUS_MAX);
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
