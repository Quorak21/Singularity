import {
  ARENA,
  ENEMIES,
  MAX_ENEMIES,
  RADIO_TOWER_BODY_RADIUS,
  RADIO_TOWER_CHARGE_MS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_CHARGE_RESET_MS,
  RADIO_TOWER_HUD_MS,
  RADIO_TOWER_INTERVAL_MS,
  RADIO_TOWER_MAX_ACTIVE,
  RADIO_TOWER_MIN_SEPARATION,
  RADIO_TOWER_NEAR_PLAYER_DIST,
  RADIO_TOWER_OBJECT_POOL,
  RADIO_TOWER_PLACE_ATTEMPTS,
  RADIO_TOWER_PRESSURE_MAX_BANK,
  RADIO_TOWER_PRESSURE_PER_SEC,
  RADIO_TOWER_PRESSURE_SPAWN_MAX,
  RADIO_TOWER_PRESSURE_SPAWN_MIN,
  RADIO_TOWER_SPAWN_MAX_DIST,
  RADIO_TOWER_SPAWN_MIN_DIST,
  RADIO_TOWER_TOAST_LIFE_MS,
  RADIO_TOWER_WALL_MARGIN,
  SCRAP_DRONE_ENEMY_ID,
  SHOOTER_ENEMY_ID,
  SPAWN_DIRECTOR,
  nextRadioTowerBossWindowResumeMs,
  radioTowerOverlapsBossWindow,
} from "../data";
import { grantRunObject } from "./chests";
import { spawnChestOpenFx } from "./fx";
import { nextEntityId } from "./ids";
import { isClearOfObstacles } from "./obstacles";
import { queueSfx } from "./sfx";
import { spawnEnemy } from "./spawn";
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

export function countUncompletedRadioTowers(state: GameState): number {
  let count = 0;
  for (const tower of state.radioTowers) {
    if (!tower.completed) {
      count += 1;
    }
  }
  return count;
}

export function isPlayerInRadioTowerRange(state: GameState, tower: RadioTower): boolean {
  const dx = state.player.x - tower.x;
  const dy = state.player.y - tower.y;
  const radius = tower.chargeRadius;
  return dx * dx + dy * dy <= radius * radius;
}

function farEnoughFromTowers(state: GameState, x: number, y: number): boolean {
  const minSq = RADIO_TOWER_MIN_SEPARATION * RADIO_TOWER_MIN_SEPARATION;
  for (const tower of state.radioTowers) {
    const dx = x - tower.x;
    const dy = y - tower.y;
    if (dx * dx + dy * dy < minSq) {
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
    completed: false,
    charging: false,
  };
  state.radioTowers.push(tower);
  state.radioTowerHudMs = RADIO_TOWER_HUD_MS;
  return tower;
}

export function spawnRadioTower(state: GameState): RadioTower | null {
  if (countUncompletedRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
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
  if (countUncompletedRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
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
  if (tower.completed) {
    return;
  }
  tower.completed = true;
  tower.charging = false;
  tower.chargeMs = RADIO_TOWER_CHARGE_MS;
  tower.displayChargeMs = RADIO_TOWER_CHARGE_MS;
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
    if (tower.completed) {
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

const SHOOTER_UNLOCK_MS =
  SPAWN_DIRECTOR.types.find((entry) => entry.enemyId === SHOOTER_ENEMY_ID)?.unlockTimeMs ?? 0;

function pressureEnemyId(state: GameState): string {
  if (state.timeMs >= SHOOTER_UNLOCK_MS && ENEMIES[SHOOTER_ENEMY_ID] && state.rng.next() < 0.28) {
    return SHOOTER_ENEMY_ID;
  }
  return SCRAP_DRONE_ENEMY_ID;
}

function trySpawnPressureEnemy(state: GameState, tower: RadioTower): boolean {
  if (state.enemies.length >= MAX_ENEMIES) {
    return false;
  }
  const enemyId = pressureEnemyId(state);
  const def = ENEMIES[enemyId];
  if (!def) {
    return false;
  }
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(RADIO_TOWER_PRESSURE_SPAWN_MIN, RADIO_TOWER_PRESSURE_SPAWN_MAX);
    const x = tower.x + Math.cos(angle) * dist;
    const y = tower.y + Math.sin(angle) * dist;
    if (!isClearOfObstacles(state, x, y, def.radius)) {
      continue;
    }
    spawnEnemy(state, enemyId, x, y);
    return true;
  }
  return false;
}

function tickTowerPressure(state: GameState, dt: number): void {
  let charging = false;
  for (const tower of state.radioTowers) {
    if (tower.charging && !tower.completed) {
      charging = true;
      break;
    }
  }
  if (!charging) {
    state.radioTowerPressureBudget = 0;
    return;
  }
  state.radioTowerPressureBudget = Math.min(
    RADIO_TOWER_PRESSURE_MAX_BANK,
    state.radioTowerPressureBudget + RADIO_TOWER_PRESSURE_PER_SEC * dt,
  );
  while (state.radioTowerPressureBudget >= 1) {
    let spawned = false;
    for (const tower of state.radioTowers) {
      if (!tower.charging || tower.completed) {
        continue;
      }
      if (trySpawnPressureEnemy(state, tower)) {
        spawned = true;
        break;
      }
    }
    if (!spawned) {
      break;
    }
    state.radioTowerPressureBudget -= 1;
  }
}

function tickTowerCharge(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  const resetDrain =
    RADIO_TOWER_CHARGE_RESET_MS > 0
      ? (RADIO_TOWER_CHARGE_MS / RADIO_TOWER_CHARGE_RESET_MS) * dtMs
      : RADIO_TOWER_CHARGE_MS;
  for (const tower of state.radioTowers) {
    tower.ageMs += dtMs;
    if (tower.completed) {
      tower.charging = false;
      continue;
    }
    const inside = isPlayerInRadioTowerRange(state, tower);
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
  if (countUncompletedRadioTowers(state) >= RADIO_TOWER_MAX_ACTIVE) {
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
  tickTowerPressure(state, dt);
}

