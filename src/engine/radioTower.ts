import {
  ARENA,
  RADIO_TOWER_BODY_RADIUS,
  RADIO_TOWER_CHARGE_MS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_CHARGE_RESET_MS,
  RADIO_TOWER_FADE_OUT_MS,
  RADIO_TOWER_HUD_MS,
  RADIO_TOWER_INTERVAL_MS,
  RADIO_TOWER_MAX_ACTIVE,
  RADIO_TOWER_MIN_SEPARATION,
  RADIO_TOWER_NEAR_PLAYER_DIST,
  RADIO_TOWER_OBJECT_POOL,
  RADIO_TOWER_PLACE_ATTEMPTS,
  RADIO_TOWER_SPAWN_MAX_DIST,
  RADIO_TOWER_SPAWN_MIN_DIST,
  RADIO_TOWER_TOAST_LIFE_MS,
  RADIO_TOWER_WALL_MARGIN,
  MAP_STRUCTURE_CLEARANCE,
  nextRadioTowerBossWindowResumeMs,
  radioTowerOverlapsBossWindow,
} from "../data";
import { grantRunObject } from "./chests";
import { spawnChestOpenFx } from "./fx";
import { nextEntityId } from "./ids";
import { hasClearObstaclePath, isClearOfObstacles } from "./obstacles";
import { queueSfx } from "./sfx";
import type { GameState, RadioTower } from "./types";

function towerCenterLimit(): { maxX: number; maxY: number } {
  const inset = RADIO_TOWER_WALL_MARGIN + RADIO_TOWER_BODY_RADIUS;
  return {
    maxX: Math.max(0, ARENA.halfWidth - inset),
    maxY: Math.max(0, ARENA.halfHeight - inset),
  };
}

export function isRadioTowerInsideArena(x: number, y: number): boolean {
  const limit = towerCenterLimit();
  return x >= -limit.maxX && x <= limit.maxX && y >= -limit.maxY && y <= limit.maxY;
}

export function countActiveRadioTowers(state: GameState): number {
  let count = 0;
  for (const tower of state.radioTowers) {
    if (!(tower.fadeOutMs > 0)) {
      count += 1;
    }
  }
  return count;
}

function isRadioTowerActive(tower: RadioTower): boolean {
  return !(tower.fadeOutMs > 0);
}

export function isPlayerInRadioTowerRange(state: GameState, tower: RadioTower): boolean {
  const dx = state.player.x - tower.x;
  const dy = state.player.y - tower.y;
  const radius = tower.chargeRadius;
  if (dx * dx + dy * dy > radius * radius) {
    return false;
  }
  return hasClearObstaclePath(state.obstacles, state.player.x, state.player.y, tower.x, tower.y);
}

function farEnoughFromTowers(state: GameState, x: number, y: number): boolean {
  const minSq = RADIO_TOWER_MIN_SEPARATION * RADIO_TOWER_MIN_SEPARATION;
  for (const tower of state.radioTowers) {
    if (tower.fadeOutMs > 0) {
      continue;
    }
    const dx = x - tower.x;
    const dy = y - tower.y;
    if (dx * dx + dy * dy < minSq) {
      return false;
    }
  }
  const clearSq = MAP_STRUCTURE_CLEARANCE * MAP_STRUCTURE_CLEARANCE;
  for (const terminal of state.challengeTerminals) {
    if (terminal.activated || terminal.fadeOutMs > 0) {
      continue;
    }
    const dx = x - terminal.x;
    const dy = y - terminal.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  for (const chest of state.chests) {
    const dx = x - chest.x;
    const dy = y - chest.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  return true;
}

export function radioTowerPlacementValid(state: GameState, x: number, y: number): boolean {
  if (!isRadioTowerInsideArena(x, y)) {
    return false;
  }
  if (!isClearOfObstacles(state, x, y, RADIO_TOWER_BODY_RADIUS)) {
    return false;
  }
  return farEnoughFromTowers(state, x, y);
}

function pickRadioTowerPosition(
  state: GameState,
  minDist: number,
  maxDist: number,
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < RADIO_TOWER_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(minDist, maxDist);
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (!radioTowerPlacementValid(state, x, y)) {
      continue;
    }
    const placedDist = Math.hypot(x - state.player.x, y - state.player.y);
    if (placedDist >= minDist && placedDist <= maxDist) {
      return { x, y };
    }
  }

  const limit = towerCenterLimit();
  const steps = 8;
  for (let iy = 0; iy <= steps; iy += 1) {
    for (let ix = 0; ix <= steps; ix += 1) {
      const x = -limit.maxX + ((limit.maxX * 2) * ix) / steps;
      const y = -limit.maxY + ((limit.maxY * 2) * iy) / steps;
      if (!radioTowerPlacementValid(state, x, y)) {
        continue;
      }
      const placedDist = Math.hypot(x - state.player.x, y - state.player.y);
      if (placedDist >= minDist * 0.72) {
        return { x, y };
      }
    }
  }
  return null;
}

function pushRadioTower(state: GameState, x: number, y: number): RadioTower {
  const tower: RadioTower = {
    id: nextEntityId(state),
    x,
    y,
    bodyRadius: RADIO_TOWER_BODY_RADIUS,
    chargeRadius: RADIO_TOWER_CHARGE_RADIUS,
    chargeMs: 0,
    displayChargeMs: 0,
    ageMs: 0,
    fadeOutMs: 0,
    charging: false,
  };
  state.radioTowers.push(tower);
  state.radioTowerHudMs = RADIO_TOWER_HUD_MS;
  return tower;
}

export function spawnRadioTower(state: GameState): RadioTower | null {
  if (countActiveRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
    return null;
  }
  const position = pickRadioTowerPosition(
    state,
    RADIO_TOWER_SPAWN_MIN_DIST,
    RADIO_TOWER_SPAWN_MAX_DIST,
  );
  if (!position) {
    return null;
  }
  return pushRadioTower(state, position.x, position.y);
}

export function spawnRadioTowerNearPlayer(state: GameState): RadioTower | null {
  if (state.status !== "playing" && state.status !== "paused") {
    return null;
  }
  if (countActiveRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
    return null;
  }
  const near = pickRadioTowerPosition(
    state,
    RADIO_TOWER_NEAR_PLAYER_DIST,
    RADIO_TOWER_NEAR_PLAYER_DIST + 80,
  );
  if (near) {
    return pushRadioTower(state, near.x, near.y);
  }
  return spawnRadioTower(state);
}

function pickTowerRewardId(state: GameState): string | null {
  const pool = RADIO_TOWER_OBJECT_POOL;
  if (pool.length === 0) {
    return null;
  }
  if (pool.length === 1) {
    return pool[0] ?? null;
  }
  return state.rng.pick(pool);
}

function completeRadioTower(state: GameState, tower: RadioTower): void {
  if (!isRadioTowerActive(tower)) {
    return;
  }
  tower.fadeOutMs = RADIO_TOWER_FADE_OUT_MS;
  tower.charging = false;
  tower.chargeMs = RADIO_TOWER_CHARGE_MS;
  tower.displayChargeMs = 0;
  const objectId = pickTowerRewardId(state);
  if (objectId) {
    grantRunObject(state, objectId, RADIO_TOWER_TOAST_LIFE_MS);
  }
  spawnChestOpenFx(state, tower.x, tower.y, 0xff_c1_4a, 320);
  queueSfx(state, "radioTowerSuccess");
}

export function completeRadioTowerCharge(state: GameState): boolean {
  if (state.status !== "playing" && state.status !== "paused") {
    return false;
  }
  let chosen: RadioTower | null = null;
  let chosenD2 = Number.POSITIVE_INFINITY;
  for (const tower of state.radioTowers) {
    if (!isRadioTowerActive(tower)) {
      continue;
    }
    if (isPlayerInRadioTowerRange(state, tower)) {
      chosen = tower;
      break;
    }
    const dx = state.player.x - tower.x;
    const dy = state.player.y - tower.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < chosenD2) {
      chosen = tower;
      chosenD2 = d2;
    }
  }
  if (!chosen) {
    return false;
  }
  completeRadioTower(state, chosen);
  return true;
}

function tickTowerCharge(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  const resetDrain =
    RADIO_TOWER_CHARGE_RESET_MS > 0
      ? (RADIO_TOWER_CHARGE_MS / RADIO_TOWER_CHARGE_RESET_MS) * dtMs
      : RADIO_TOWER_CHARGE_MS;
  for (const tower of state.radioTowers) {
    tower.ageMs += dtMs;
    if (!isRadioTowerActive(tower)) {
      tower.charging = false;
      tower.fadeOutMs = Math.max(0, tower.fadeOutMs - dtMs);
      continue;
    }
    const inside = state.player.hp > 0 && isPlayerInRadioTowerRange(state, tower);
    if (inside) {
      tower.charging = true;
      tower.chargeMs = Math.min(RADIO_TOWER_CHARGE_MS, tower.chargeMs + dtMs);
      tower.displayChargeMs = tower.chargeMs;
      if (tower.chargeMs >= RADIO_TOWER_CHARGE_MS) {
        completeRadioTower(state, tower);
      }
      continue;
    }
    tower.charging = false;
    tower.chargeMs = 0;
    if (tower.displayChargeMs > 0) {
      tower.displayChargeMs = Math.max(0, tower.displayChargeMs - resetDrain);
    }
  }
}

function maybeSpawnScheduledRadioTower(state: GameState): void {
  if (!state.autoSpawn) {
    return;
  }
  if (state.timeMs + 0.5 < state.nextRadioTowerMs) {
    return;
  }
  if (radioTowerOverlapsBossWindow(state.timeMs)) {
    const resume = nextRadioTowerBossWindowResumeMs(state.timeMs);
    if (resume !== null) {
      state.nextRadioTowerMs = resume;
    }
    return;
  }
  if (countActiveRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
    state.nextRadioTowerMs = state.timeMs + RADIO_TOWER_INTERVAL_MS;
    return;
  }
  const spawned = spawnRadioTower(state);
  if (spawned) {
    state.nextRadioTowerMs = state.timeMs + RADIO_TOWER_INTERVAL_MS;
    return;
  }
  state.nextRadioTowerMs = state.timeMs + 1000;
}

export function tickRadioTowers(state: GameState, dt: number): void {
  if (state.radioTowerHudMs > 0) {
    state.radioTowerHudMs = Math.max(0, state.radioTowerHudMs - dt * 1000);
  }
  maybeSpawnScheduledRadioTower(state);
  tickTowerCharge(state, dt);
  removeFadedRadioTowers(state);
}

function removeFadedRadioTowers(state: GameState): void {
  for (let i = state.radioTowers.length - 1; i >= 0; i -= 1) {
    const tower = state.radioTowers[i];
    if (tower && tower.fadeOutMs <= 0 && tower.chargeMs >= RADIO_TOWER_CHARGE_MS) {
      state.radioTowers.splice(i, 1);
    }
  }
}

