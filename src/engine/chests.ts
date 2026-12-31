import {
  ARENA,
  CHEST_REWARD_OBJECT_ID,
  DEV_SCRAP_CHEAT_AMOUNT,
  OBJECTS,
  SCRAP_CHEST_COUNT,
  SCRAP_CHEST_CORE_READY_COLOR,
  SCRAP_CHEST_INTERACT_RADIUS,
  SCRAP_CHEST_MIN_SEPARATION,
  SCRAP_CHEST_PLACE_ATTEMPTS,
  SCRAP_CHEST_PLAYER_CLEARANCE,
  SCRAP_CHEST_RADIUS,
  SCRAP_CHEST_RING_LIFE_MS,
  SCRAP_CHEST_TOAST_LIFE_MS,
  MAP_STRUCTURE_CLEARANCE,
  SCRAP_CHEST_WALL_MARGIN,
  formatObjectPickupToast,
  getScrapChestCost,
  runObjectDamageBonus,
} from "../data";
import { circlesOverlap } from "./collision";
import { spawnChestOpenFx, spawnRunToast } from "./fx";
import { nextEntityId } from "./ids";
import { distSq } from "./math";
import { hasClearObstaclePath, isClearOfObstacles } from "./obstacles";
import type { ChestState, GameState } from "./types";

function chestCenterLimit(): { maxX: number; maxY: number } {
  const inset = SCRAP_CHEST_WALL_MARGIN + SCRAP_CHEST_RADIUS;
  return {
    maxX: Math.max(0, ARENA.halfWidth - inset),
    maxY: Math.max(0, ARENA.halfHeight - inset),
  };
}

export function isChestInsideArena(x: number, y: number): boolean {
  const limit = chestCenterLimit();
  return x >= -limit.maxX && x <= limit.maxX && y >= -limit.maxY && y <= limit.maxY;
}

function farEnough(ax: number, ay: number, bx: number, by: number, minDist: number): boolean {
  return distSq(ax, ay, bx, by) >= minDist * minDist;
}

export function isSafeChestPosition(
  state: GameState,
  x: number,
  y: number,
  ignoreChestId?: number,
): boolean {
  if (!isChestInsideArena(x, y)) {
    return false;
  }
  if (!farEnough(x, y, state.player.x, state.player.y, SCRAP_CHEST_PLAYER_CLEARANCE)) {
    return false;
  }
  if (!isClearOfObstacles(state, x, y, SCRAP_CHEST_RADIUS)) {
    return false;
  }
  for (const chest of state.chests) {
    if (ignoreChestId !== undefined && chest.id === ignoreChestId) {
      continue;
    }
    if (!farEnough(x, y, chest.x, chest.y, SCRAP_CHEST_MIN_SEPARATION)) {
      return false;
    }
  }
  for (const tower of state.radioTowers) {
    if (tower.fadeOutMs > 0) {
      continue;
    }
    if (!farEnough(x, y, tower.x, tower.y, MAP_STRUCTURE_CLEARANCE)) {
      return false;
    }
  }
  for (const terminal of state.challengeTerminals) {
    if (terminal.activated || terminal.fadeOutMs > 0) {
      continue;
    }
    if (!farEnough(x, y, terminal.x, terminal.y, MAP_STRUCTURE_CLEARANCE)) {
      return false;
    }
  }
  return true;
}

function randomChestCandidate(state: GameState): { x: number; y: number } {
  const limit = chestCenterLimit();
  return {
    x: (state.rng.next() * 2 - 1) * limit.maxX,
    y: (state.rng.next() * 2 - 1) * limit.maxY,
  };
}

function gridChestFallback(state: GameState): { x: number; y: number } | null {
  const limit = chestCenterLimit();
  const steps = 8;
  for (let iy = 0; iy <= steps; iy += 1) {
    for (let ix = 0; ix <= steps; ix += 1) {
      const x = -limit.maxX + ((limit.maxX * 2) * ix) / steps;
      const y = -limit.maxY + ((limit.maxY * 2) * iy) / steps;
      if (isSafeChestPosition(state, x, y)) {
        return { x, y };
      }
    }
  }
  return null;
}

export function pickChestPosition(state: GameState): { x: number; y: number } | null {
  for (let attempt = 0; attempt < SCRAP_CHEST_PLACE_ATTEMPTS; attempt += 1) {
    const candidate = randomChestCandidate(state);
    if (isSafeChestPosition(state, candidate.x, candidate.y)) {
      return candidate;
    }
  }
  return gridChestFallback(state);
}

function spawnChestAt(state: GameState, x: number, y: number): ChestState | null {
  if (!isSafeChestPosition(state, x, y)) {
    return null;
  }
  const chest: ChestState = {
    id: nextEntityId(state),
    x,
    y,
    radius: SCRAP_CHEST_RADIUS,
  };
  state.chests.push(chest);
  return chest;
}

export function spawnReplacementChest(state: GameState): ChestState | null {
  const position = pickChestPosition(state);
  if (!position) {
    return null;
  }
  return spawnChestAt(state, position.x, position.y);
}

export function ensureScrapChestCount(state: GameState): void {
  let guard = 0;
  while (state.chests.length < SCRAP_CHEST_COUNT && guard < SCRAP_CHEST_COUNT * 3) {
    if (!spawnReplacementChest(state)) {
      break;
    }
    guard += 1;
  }
}

export function spawnInitialChests(state: GameState): void {
  state.chests = [];
  ensureScrapChestCount(state);
}

export function isPlayerInChestRange(state: GameState, chest: ChestState): boolean {
  if (
    !circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius + SCRAP_CHEST_INTERACT_RADIUS,
      chest.x,
      chest.y,
      chest.radius,
    )
  ) {
    return false;
  }
  return hasClearObstaclePath(
    state.obstacles,
    state.player.x,
    state.player.y,
    chest.x,
    chest.y,
  );
}

export function findNearestChestInRange(state: GameState): ChestState | null {
  let nearest: ChestState | null = null;
  let nearestD2 = Number.POSITIVE_INFINITY;
  for (const chest of state.chests) {
    if (!isPlayerInChestRange(state, chest)) {
      continue;
    }
    const d2 = distSq(state.player.x, state.player.y, chest.x, chest.y);
    if (d2 < nearestD2) {
      nearest = chest;
      nearestD2 = d2;
    }
  }
  return nearest;
}

export function currentScrapChestCost(state: GameState): number {
  return getScrapChestCost(state.chestsOpened);
}

export function grantRunObject(
  state: GameState,
  objectId: string,
  toastLifeMs = SCRAP_CHEST_TOAST_LIFE_MS,
): boolean {
  const def = OBJECTS[objectId];
  if (!def) {
    return false;
  }
  const previous = state.runObjects[def.id] ?? 0;
  state.runObjects[def.id] = previous + 1;
  for (const weapon of state.weapons) {
    weapon.damage += def.damageBonus;
  }
  spawnRunToast(
    state,
    state.player.x,
    state.player.y - state.player.radius - 18,
    formatObjectPickupToast(def),
    toastLifeMs,
  );
  return true;
}

function grantChestReward(state: GameState): void {
  grantRunObject(state, CHEST_REWARD_OBJECT_ID, SCRAP_CHEST_TOAST_LIFE_MS);
}

export function applyRunObjectDamageToWeapon(state: GameState, weapon: { damage: number }): void {
  weapon.damage += runObjectDamageBonus(state.runObjects);
}

export function tryInteractScrapChest(state: GameState, interact: boolean): boolean {
  if (!interact || state.status !== "playing") {
    return false;
  }
  const chest = findNearestChestInRange(state);
  if (!chest) {
    return false;
  }
  const cost = currentScrapChestCost(state);
  if (state.scraps < cost) {
    return false;
  }

  state.scraps -= cost;
  state.chestsOpened += 1;
  state.chests = state.chests.filter((entry) => entry.id !== chest.id);
  grantChestReward(state);
  spawnChestOpenFx(state, chest.x, chest.y, SCRAP_CHEST_CORE_READY_COLOR, SCRAP_CHEST_RING_LIFE_MS);
  ensureScrapChestCount(state);
  return true;
}

export function addDevScraps(state: GameState, amount = DEV_SCRAP_CHEAT_AMOUNT): boolean {
  if (state.status !== "playing" && state.status !== "paused") {
    return false;
  }
  state.scraps += Math.max(0, Math.floor(amount));
  return true;
}
