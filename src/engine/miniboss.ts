import {
  ARENA,
  MINI_BOSS_CHARGE_AIM_MS,
  MINI_BOSS_CHARGE_LENGTH,
  MINI_BOSS_CHARGE_LOCK_MS,
  MINI_BOSS_CHARGE_SPEED,
  MINI_BOSS_CHASE_MS,
  MINI_BOSS_PROJECTILE_COLOR,
  MINI_BOSS_PROJECTILE_DAMAGE,
  MINI_BOSS_PROJECTILE_LIFETIME,
  MINI_BOSS_PROJECTILE_RADIUS,
  MINI_BOSS_PROJECTILE_SPEED,
  MINI_BOSS_RECOVER_MS,
  MINI_BOSS_VOLLEY_COUNT,
  MINI_BOSS_VOLLEY_GAP_MS,
  isMiniBossId,
} from "../data";
import { clampEntityToArena, clampPointToArena } from "./arenaClamp";
import { nextEntityId } from "./ids";
import { normalize } from "./math";
import { resolveEntityAgainstObstacles } from "./obstacles";
import { isEnergyOutageActive } from "./events";
import { enemyMoveSpeed } from "./support";
import type { EnemyState, GameState, MiniBossRuntime } from "./types";

export interface MiniBossChargeCorridor {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dirX: number;
  dirY: number;
  length: number;
  halfWidth: number;
}

export function isMiniBossEnemy(enemy: EnemyState): boolean {
  return isMiniBossId(enemy.defId);
}

export function livingMiniBoss(state: GameState): EnemyState | null {
  const runtime = state.miniBoss;
  if (runtime) {
    const tracked = state.enemies.find((enemy) => enemy.id === runtime.enemyId && enemy.hp > 0);
    if (tracked) {
      return tracked;
    }
  }
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && isMiniBossEnemy(enemy)) {
      return enemy;
    }
  }
  return null;
}

export function createMiniBossRuntime(enemy: EnemyState): MiniBossRuntime {
  return {
    enemyId: enemy.id,
    phase: "chase",
    phaseMs: MINI_BOSS_CHASE_MS,
    chargeDirX: 1,
    chargeDirY: 0,
    chargeOriginX: enemy.x,
    chargeOriginY: enemy.y,
    chargeLength: MINI_BOSS_CHARGE_LENGTH,
    chargeTraveled: 0,
    volleysFired: 0,
  };
}

export function bindMiniBossRuntime(state: GameState, enemy: EnemyState): void {
  if (!isMiniBossEnemy(enemy)) {
    return;
  }
  state.miniBoss = createMiniBossRuntime(enemy);
}

function headingTowardPlayer(state: GameState, enemy: EnemyState): { x: number; y: number } {
  const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
  if (dir.x === 0 && dir.y === 0) {
    return { x: 1, y: 0 };
  }
  return dir;
}

/** Distance max le long d'un rayon pour que le centre du Broyeur reste dans l'arène. */
export function maxChargeTravel(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  radius: number,
  length: number,
): number {
  const maxX = Math.max(0, ARENA.halfWidth - radius);
  const maxY = Math.max(0, ARENA.halfHeight - radius);
  let travel = Math.max(0, length);
  if (dirX > 1e-8) {
    travel = Math.min(travel, (maxX - originX) / dirX);
  } else if (dirX < -1e-8) {
    travel = Math.min(travel, (-maxX - originX) / dirX);
  }
  if (dirY > 1e-8) {
    travel = Math.min(travel, (maxY - originY) / dirY);
  } else if (dirY < -1e-8) {
    travel = Math.min(travel, (-maxY - originY) / dirY);
  }
  return Math.max(0, travel);
}

export function miniBossChargeCorridor(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  radius: number,
  length = MINI_BOSS_CHARGE_LENGTH,
): MiniBossChargeCorridor {
  let heading = normalize(dirX, dirY);
  if (heading.x === 0 && heading.y === 0) {
    heading = { x: 1, y: 0 };
  }
  const travel = maxChargeTravel(originX, originY, heading.x, heading.y, radius, length);
  return {
    x1: originX,
    y1: originY,
    x2: originX + heading.x * travel,
    y2: originY + heading.y * travel,
    dirX: heading.x,
    dirY: heading.y,
    length: travel,
    halfWidth: radius,
  };
}

export function miniBossCorridorFromRuntime(
  enemy: EnemyState,
  runtime: MiniBossRuntime,
): MiniBossChargeCorridor {
  const originX = runtime.phase === "charge" ? runtime.chargeOriginX : enemy.x;
  const originY = runtime.phase === "charge" ? runtime.chargeOriginY : enemy.y;
  return miniBossChargeCorridor(
    originX,
    originY,
    runtime.chargeDirX,
    runtime.chargeDirY,
    enemy.radius,
    MINI_BOSS_CHARGE_LENGTH,
  );
}

function refreshChargeAim(state: GameState, enemy: EnemyState, runtime: MiniBossRuntime): void {
  const heading = headingTowardPlayer(state, enemy);
  const corridor = miniBossChargeCorridor(
    enemy.x,
    enemy.y,
    heading.x,
    heading.y,
    enemy.radius,
    MINI_BOSS_CHARGE_LENGTH,
  );
  runtime.chargeDirX = corridor.dirX;
  runtime.chargeDirY = corridor.dirY;
  runtime.chargeOriginX = enemy.x;
  runtime.chargeOriginY = enemy.y;
  runtime.chargeLength = corridor.length;
}

function fireMiniBossVolley(state: GameState, enemy: EnemyState, wave: number): void {
  if (isEnergyOutageActive(state)) {
    return;
  }
  const count = Math.max(8, Math.min(10, MINI_BOSS_VOLLEY_COUNT));
  const step = (Math.PI * 2) / count;
  const offset = wave <= 0 ? 0 : step * 0.5;
  for (let i = 0; i < count; i += 1) {
    const angle = offset + i * step;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    state.projectiles.push({
      id: nextEntityId(state),
      x: enemy.x + dirX * (enemy.radius + 4),
      y: enemy.y + dirY * (enemy.radius + 4),
      vx: dirX * MINI_BOSS_PROJECTILE_SPEED,
      vy: dirY * MINI_BOSS_PROJECTILE_SPEED,
      damage: MINI_BOSS_PROJECTILE_DAMAGE * enemy.damageScale,
      radius: MINI_BOSS_PROJECTILE_RADIUS,
      lifeMs: MINI_BOSS_PROJECTILE_LIFETIME * 1000,
      color: MINI_BOSS_PROJECTILE_COLOR,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
      overclockTier: 0,
    });
  }
}

function startChargeAim(state: GameState, enemy: EnemyState, runtime: MiniBossRuntime): void {
  runtime.phase = "chargeAim";
  runtime.phaseMs = MINI_BOSS_CHARGE_AIM_MS;
  runtime.chargeTraveled = 0;
  runtime.volleysFired = 0;
  refreshChargeAim(state, enemy, runtime);
}

function startChargeLock(runtime: MiniBossRuntime): void {
  runtime.phase = "chargeLock";
  runtime.phaseMs = MINI_BOSS_CHARGE_LOCK_MS;
}

function startCharge(enemy: EnemyState, runtime: MiniBossRuntime): void {
  runtime.phase = "charge";
  runtime.phaseMs = 0;
  runtime.chargeOriginX = enemy.x;
  runtime.chargeOriginY = enemy.y;
  runtime.chargeTraveled = 0;
}

function startRecover(runtime: MiniBossRuntime): void {
  runtime.phase = "recover";
  runtime.phaseMs = MINI_BOSS_RECOVER_MS;
}

function startVolley(runtime: MiniBossRuntime): void {
  runtime.phase = "volley";
  runtime.phaseMs = 0;
  runtime.volleysFired = 0;
}

function startChase(runtime: MiniBossRuntime): void {
  runtime.phase = "chase";
  runtime.phaseMs = MINI_BOSS_CHASE_MS;
  runtime.chargeTraveled = 0;
  runtime.volleysFired = 0;
}

export function isMiniBossPlanted(state: GameState, enemy: EnemyState): boolean {
  if (!isMiniBossEnemy(enemy) || !state.miniBoss || state.miniBoss.enemyId !== enemy.id) {
    return false;
  }
  const phase = state.miniBoss.phase;
  return phase !== "chase";
}

export function updateMiniBoss(state: GameState, dt: number): void {
  const enemy = livingMiniBoss(state);
  if (!enemy) {
    state.miniBoss = null;
    return;
  }
  if (!state.miniBoss || state.miniBoss.enemyId !== enemy.id) {
    state.miniBoss = createMiniBossRuntime(enemy);
  }
  const runtime = state.miniBoss;
  const dtMs = dt * 1000;

  if (runtime.phase === "chase") {
    const dir = headingTowardPlayer(state, enemy);
    const speed = enemyMoveSpeed(state, enemy);
    enemy.x += dir.x * speed * dt;
    enemy.y += dir.y * speed * dt;
    resolveEntityAgainstObstacles(state, enemy);
    clampEntityToArena(enemy);
    resolveEntityAgainstObstacles(state, enemy);
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startChargeAim(state, enemy, runtime);
    }
    return;
  }

  if (runtime.phase === "chargeAim") {
    refreshChargeAim(state, enemy, runtime);
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startChargeLock(runtime);
    }
    return;
  }

  if (runtime.phase === "chargeLock") {
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startCharge(enemy, runtime);
    }
    return;
  }

  if (runtime.phase === "charge") {
    const remaining = Math.max(0, runtime.chargeLength - runtime.chargeTraveled);
    const step = Math.min(remaining, MINI_BOSS_CHARGE_SPEED * dt);
    enemy.x += runtime.chargeDirX * step;
    enemy.y += runtime.chargeDirY * step;
    runtime.chargeTraveled += step;
    const hitObstacle = resolveEntityAgainstObstacles(state, enemy);
    clampEntityToArena(enemy);
    resolveEntityAgainstObstacles(state, enemy);
    if (hitObstacle) {
      startRecover(runtime);
      return;
    }
    if (runtime.chargeTraveled + 0.01 >= runtime.chargeLength || step <= 0) {
      const end = clampPointToArena(
        runtime.chargeOriginX + runtime.chargeDirX * runtime.chargeLength,
        runtime.chargeOriginY + runtime.chargeDirY * runtime.chargeLength,
        enemy.radius,
      );
      enemy.x = end.x;
      enemy.y = end.y;
      resolveEntityAgainstObstacles(state, enemy);
      clampEntityToArena(enemy);
      resolveEntityAgainstObstacles(state, enemy);
      startRecover(runtime);
    }
    return;
  }

  if (runtime.phase === "recover") {
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startVolley(runtime);
      fireMiniBossVolley(state, enemy, 0);
      runtime.volleysFired = 1;
      runtime.phaseMs = MINI_BOSS_VOLLEY_GAP_MS;
    }
    return;
  }

  runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
  if (runtime.phaseMs <= 0 && runtime.volleysFired < 2) {
    fireMiniBossVolley(state, enemy, 1);
    runtime.volleysFired = 2;
    startChase(runtime);
  }
}

export function syncMiniBossRuntime(state: GameState): void {
  const enemy = livingMiniBoss(state);
  if (!enemy) {
    state.miniBoss = null;
    return;
  }
  if (!state.miniBoss || state.miniBoss.enemyId !== enemy.id) {
    state.miniBoss = createMiniBossRuntime(enemy);
  }
}
