import {
  ARENA,
  GRAVITY_BOSS_PULL_FACTOR,
  GRAVITY_ENEMY_PULL_SPEED,
  GRAVITY_LOOT_PULL_SPEED,
  GRAVITY_PLAYER_PULL_RATIO,
  GRAVITY_PROJECTILE_PULL_ACCEL,
  GRAVITY_WELL_CORE_RADIUS,
  GRAVITY_WELL_COUNT_MAX,
  GRAVITY_WELL_COUNT_MIN,
  GRAVITY_WELL_MIN_DISTANCE,
  GRAVITY_WELL_MIN_SEPARATION,
  GRAVITY_WELL_NEAR_COUNT,
  GRAVITY_WELL_NEAR_MAX,
  GRAVITY_WELL_NEAR_MIN,
  GRAVITY_WELL_PLACE_ATTEMPTS,
  GRAVITY_WELL_PLAYER_CLEARANCE,
  GRAVITY_WELL_RADIUS_MAX,
  GRAVITY_WELL_RADIUS_MIN,
  gravityShiftFade,
  gravityWellFalloff,
  isBossEnemyId,
} from "../data";
import { clampEntityToArena, clampPointToArena } from "./arenaClamp";
import { nextEntityId } from "./ids";
import { playerJammerSlowFactor } from "./jammer";
import { playerWalkSpeed } from "./perks";
import { circleHitsAnyObstacle, resolveEntityAgainstObstacles } from "./obstacles";
import { isDemonEnemy } from "./joker";
import { isStationaryEnemy } from "./support";
import type { GameState, GravityWell } from "./types";

const pullScratch = { x: 0, y: 0 };

export function isGravityShiftActive(state: GameState): boolean {
  return state.activeEvent?.id === "gravityShift";
}

export function gravityShiftForceFade(state: GameState): number {
  const event = state.activeEvent;
  if (!event || event.id !== "gravityShift") {
    return 0;
  }
  return gravityShiftFade(event.remainingMs, event.durationMs);
}

function wellFitsArena(x: number, y: number, radius: number): boolean {
  const clamped = clampPointToArena(x, y, radius);
  return clamped.x === x && clamped.y === y;
}

export function gravityWellPlacementValid(
  state: GameState,
  x: number,
  y: number,
  placed: ReadonlyArray<GravityWell>,
  coreRadius = GRAVITY_WELL_CORE_RADIUS,
): boolean {
  if (!wellFitsArena(x, y, coreRadius) || circleHitsAnyObstacle(state.obstacles, x, y, coreRadius)) {
    return false;
  }
  const playerDx = x - state.player.x;
  const playerDy = y - state.player.y;
  const playerClearSq = GRAVITY_WELL_PLAYER_CLEARANCE * GRAVITY_WELL_PLAYER_CLEARANCE;
  if (playerDx * playerDx + playerDy * playerDy < playerClearSq) {
    return false;
  }
  const minSepSq = GRAVITY_WELL_MIN_SEPARATION * GRAVITY_WELL_MIN_SEPARATION;
  for (const well of placed) {
    const dx = x - well.x;
    const dy = y - well.y;
    if (dx * dx + dy * dy < minSepSq) {
      return false;
    }
  }
  return true;
}

function placeGravityWell(
  state: GameState,
  placed: ReadonlyArray<GravityWell>,
): { x: number; y: number } | null {
  const radius = GRAVITY_WELL_CORE_RADIUS;
  const maxX = Math.max(0, ARENA.halfWidth - radius);
  const maxY = Math.max(0, ARENA.halfHeight - radius);
  for (let attempt = 0; attempt < GRAVITY_WELL_PLACE_ATTEMPTS; attempt += 1) {
    const x = state.rng.range(-maxX, maxX);
    const y = state.rng.range(-maxY, maxY);
    if (gravityWellPlacementValid(state, x, y, placed, radius)) {
      return { x, y };
    }
  }
  return null;
}

function placeNearPlayerWell(
  state: GameState,
  placed: ReadonlyArray<GravityWell>,
): { x: number; y: number } | null {
  const radius = GRAVITY_WELL_CORE_RADIUS;
  for (let attempt = 0; attempt < GRAVITY_WELL_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(GRAVITY_WELL_NEAR_MIN, GRAVITY_WELL_NEAR_MAX);
    const rawX = state.player.x + Math.cos(angle) * dist;
    const rawY = state.player.y + Math.sin(angle) * dist;
    const clamped = clampPointToArena(rawX, rawY, radius);
    if (gravityWellPlacementValid(state, clamped.x, clamped.y, placed, radius)) {
      const dx = clamped.x - state.player.x;
      const dy = clamped.y - state.player.y;
      const placedDist = Math.hypot(dx, dy);
      if (placedDist >= GRAVITY_WELL_NEAR_MIN && placedDist <= GRAVITY_WELL_NEAR_MAX) {
        return { x: clamped.x, y: clamped.y };
      }
    }
  }
  return placeGravityWell(state, placed);
}

function pushGravityWell(state: GameState, x: number, y: number): void {
  const well: GravityWell = {
    id: nextEntityId(state),
    x,
    y,
    radius: state.rng.range(GRAVITY_WELL_RADIUS_MIN, GRAVITY_WELL_RADIUS_MAX),
    coreRadius: GRAVITY_WELL_CORE_RADIUS,
  };
  state.gravityWells.push(well);
}

export function spawnGravityWells(state: GameState): void {
  state.gravityWells.length = 0;
  const span = Math.max(0, GRAVITY_WELL_COUNT_MAX - GRAVITY_WELL_COUNT_MIN);
  const count = GRAVITY_WELL_COUNT_MIN + (span > 0 && state.rng.next() >= 0.5 ? span : 0);
  const nearCount = Math.min(GRAVITY_WELL_NEAR_COUNT, count);
  for (let i = 0; i < nearCount; i += 1) {
    const placed = placeNearPlayerWell(state, state.gravityWells);
    if (!placed) {
      break;
    }
    pushGravityWell(state, placed.x, placed.y);
  }
  for (let i = state.gravityWells.length; i < count; i += 1) {
    const placed = placeGravityWell(state, state.gravityWells);
    if (!placed) {
      break;
    }
    pushGravityWell(state, placed.x, placed.y);
  }
}

export function clearGravityWells(state: GameState): void {
  state.gravityWells.length = 0;
}

/** Écrit l'attraction combinée dans `out`, sans allocation. */
export function writeGravityPull(
  wells: ReadonlyArray<GravityWell>,
  x: number,
  y: number,
  maxPull: number,
  fade: number,
  out: { x: number; y: number },
): void {
  out.x = 0;
  out.y = 0;
  if (!(maxPull > 0) || !(fade > 0) || wells.length === 0) {
    return;
  }

  for (const well of wells) {
    const dx = well.x - x;
    const dy = well.y - y;
    const distSq = dx * dx + dy * dy;
    const radius = well.radius;
    if (!(radius > 0) || distSq >= radius * radius) {
      continue;
    }
    if (distSq <= GRAVITY_WELL_MIN_DISTANCE * GRAVITY_WELL_MIN_DISTANCE) {
      continue;
    }
    const dist = Math.sqrt(distSq);
    if (!Number.isFinite(dist) || dist <= GRAVITY_WELL_MIN_DISTANCE) {
      continue;
    }
    const falloff = gravityWellFalloff(dist, radius);
    if (!(falloff > 0)) {
      continue;
    }
    const mag = maxPull * falloff * fade;
    out.x += (dx / dist) * mag;
    out.y += (dy / dist) * mag;
  }

  const magSq = out.x * out.x + out.y * out.y;
  const cap = maxPull * fade;
  if (magSq > cap * cap && magSq > 0) {
    const mag = Math.sqrt(magSq);
    if (Number.isFinite(mag) && mag > 0) {
      const scale = cap / mag;
      out.x *= scale;
      out.y *= scale;
    } else {
      out.x = 0;
      out.y = 0;
    }
  }

  if (!Number.isFinite(out.x) || !Number.isFinite(out.y)) {
    out.x = 0;
    out.y = 0;
  }
}

function applyPullToMover(
  state: GameState,
  entity: { x: number; y: number; radius: number },
  maxPull: number,
  fade: number,
  dt: number,
): void {
  writeGravityPull(state.gravityWells, entity.x, entity.y, maxPull, fade, pullScratch);
  if (pullScratch.x === 0 && pullScratch.y === 0) {
    return;
  }
  entity.x += pullScratch.x * dt;
  entity.y += pullScratch.y * dt;
  if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y)) {
    entity.x = Number.isFinite(entity.x) ? entity.x : 0;
    entity.y = Number.isFinite(entity.y) ? entity.y : 0;
  }
  resolveEntityAgainstObstacles(state, entity);
  clampEntityToArena(entity);
  resolveEntityAgainstObstacles(state, entity);
}

export function applyGravityToPlayer(state: GameState, dt: number): void {
  if (!isGravityShiftActive(state) || state.gravityWells.length === 0) {
    return;
  }
  const fade = gravityShiftForceFade(state);
  const walkSpeed = playerWalkSpeed(state, playerJammerSlowFactor(state));
  const maxPull = Math.max(0, walkSpeed * GRAVITY_PLAYER_PULL_RATIO);
  applyPullToMover(state, state.player, maxPull, fade, dt);
}

export function applyGravityToEnemies(state: GameState, dt: number): void {
  if (!isGravityShiftActive(state) || state.gravityWells.length === 0) {
    return;
  }
  const fade = gravityShiftForceFade(state);
  if (!(fade > 0)) {
    return;
  }
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || isStationaryEnemy(enemy) || isDemonEnemy(enemy)) {
      continue;
    }
    const factor = isBossEnemyId(enemy.defId) ? GRAVITY_BOSS_PULL_FACTOR : 1;
    const maxPull = GRAVITY_ENEMY_PULL_SPEED * factor;
    applyPullToMover(state, enemy, maxPull, fade, dt);
  }
}

export function applyGravityToLoot(
  state: GameState,
  item: { x: number; y: number; radius: number },
  dt: number,
): void {
  if (!isGravityShiftActive(state) || state.gravityWells.length === 0) {
    return;
  }
  const fade = gravityShiftForceFade(state);
  applyPullToMover(state, item, GRAVITY_LOOT_PULL_SPEED, fade, dt);
}

export function applyGravityToProjectile(
  state: GameState,
  projectile: { x: number; y: number; vx: number; vy: number },
  dt: number,
): void {
  if (!isGravityShiftActive(state) || state.gravityWells.length === 0) {
    return;
  }
  const fade = gravityShiftForceFade(state);
  writeGravityPull(
    state.gravityWells,
    projectile.x,
    projectile.y,
    GRAVITY_PROJECTILE_PULL_ACCEL,
    fade,
    pullScratch,
  );
  projectile.vx += pullScratch.x * dt;
  projectile.vy += pullScratch.y * dt;
  if (!Number.isFinite(projectile.vx) || !Number.isFinite(projectile.vy)) {
    projectile.vx = Number.isFinite(projectile.vx) ? projectile.vx : 0;
    projectile.vy = Number.isFinite(projectile.vy) ? projectile.vy : 0;
  }
}
