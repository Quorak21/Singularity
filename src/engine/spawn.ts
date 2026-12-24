import { ARENA, ENEMIES, MAX_ENEMIES, RELAY_ENEMY_ID, SPAWN_DIRECTOR } from "../data";
import type { EnemyDef, FormationDef, SpawnClass, SpawnDirectorDef, SpawnTypeDef } from "../data/types";
import { clamp } from "./math";
import { isRelayEnemy } from "./support";
import type { EnemyState, GameState } from "./types";

const SPAWN_CLEARANCE = 72;
const SPAWN_ATTEMPTS = 28;
const SPAWN_SWEEP = 24;

function requireEnemy(defId: string) {
  const def = ENEMIES[defId];
  if (!def) {
    throw new Error(`Unknown enemy: ${defId}`);
  }
  return def;
}

function initialFireCooldownMs(def: EnemyDef): number {
  const cooldown =
    def.ranged?.fireCooldownMs ?? def.laser?.fireCooldownMs ?? def.zone?.dropCooldownMs;
  if (cooldown === undefined) {
    return 0;
  }
  return Math.min(500, cooldown);
}

function nextId(state: GameState): number {
  const id = state.nextId;
  state.nextId += 1;
  return id;
}

function clampEntityToArena(entity: { x: number; y: number; radius: number }): void {
  const maxX = Math.max(0, ARENA.halfWidth - entity.radius);
  const maxY = Math.max(0, ARENA.halfHeight - entity.radius);
  entity.x = clamp(entity.x, -maxX, maxX);
  entity.y = clamp(entity.y, -maxY, maxY);
}

export function spawnEnemy(state: GameState, defId: string, x: number, y: number): EnemyState {
  const def = requireEnemy(defId);
  const enemy: EnemyState = {
    id: nextId(state),
    defId: def.id,
    x,
    y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    moveSpeed: def.moveSpeed,
    contactDamage: def.contactDamage,
    radius: def.radius,
    xp: def.xp,
    contactCooldownMs: 0,
    hitFlashMs: 0,
    telegraphMs: 0,
    fireCooldownMs: initialFireCooldownMs(def),
    aimX: x,
    aimY: y,
    aimLocked: false,
    supportBuffed: false,
  };
  state.enemies.push(enemy);
  clampEntityToArena(enemy);
  enemy.aimX = enemy.x;
  enemy.aimY = enemy.y;
  return enemy;
}

export function countAlive(state: GameState, enemyId: string): number {
  let count = 0;
  for (const enemy of state.enemies) {
    if (enemy.defId === enemyId && enemy.hp > 0) {
      count += 1;
    }
  }
  return count;
}

function rampValue(timeMs: number, rampMs: number, start: number, end: number): number {
  const ramp = Math.max(1, rampMs);
  const t = Math.min(1, Math.max(0, timeMs / ramp));
  return start + (end - start) * t;
}

export function budgetPerSecond(timeMs: number, director: SpawnDirectorDef = SPAWN_DIRECTOR): number {
  return rampValue(timeMs, director.budgetRampMs, director.budgetPerSecondStart, director.budgetPerSecondEnd);
}

export function specialistBudgetPerSecond(
  timeMs: number,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  return rampValue(
    timeMs,
    director.budgetRampMs,
    director.specialistBudgetPerSecondStart,
    director.specialistBudgetPerSecondEnd,
  );
}

function typeUnlocked(entry: SpawnTypeDef, timeMs: number): boolean {
  return timeMs >= entry.unlockTimeMs;
}

function typeById(director: SpawnDirectorDef, enemyId: string): SpawnTypeDef | undefined {
  return director.types.find((entry) => entry.enemyId === enemyId);
}

function underAliveCap(state: GameState, entry: SpawnTypeDef): boolean {
  if (entry.maxAlive === undefined) {
    return true;
  }
  return countAlive(state, entry.enemyId) < entry.maxAlive;
}

function canPlaceEnemy(state: GameState, enemyId: string, director: SpawnDirectorDef): boolean {
  if (state.enemies.length >= MAX_ENEMIES) {
    return false;
  }
  const entry = director.types.find((type) => type.enemyId === enemyId);
  if (!entry) {
    return countAlive(state, enemyId) < MAX_ENEMIES;
  }
  return underAliveCap(state, entry);
}

function eligibleTypes(
  state: GameState,
  director: SpawnDirectorDef,
  spawnClass: SpawnClass,
): Array<SpawnTypeDef> {
  return director.types.filter(
    (entry) =>
      entry.spawnClass === spawnClass &&
      typeUnlocked(entry, state.timeMs) &&
      underAliveCap(state, entry) &&
      ENEMIES[entry.enemyId] !== undefined,
  );
}

function affordableTypes(entries: Array<SpawnTypeDef>, budget: number): Array<SpawnTypeDef> {
  return entries.filter((entry) => budget >= entry.budgetCost);
}

function pickWeightedType(state: GameState, entries: Array<SpawnTypeDef>): SpawnTypeDef | null {
  let total = 0;
  for (const entry of entries) {
    total += Math.max(0, entry.spawnWeight);
  }
  if (total <= 0) {
    return entries[0] ?? null;
  }

  let roll = state.rng.next() * total;
  for (const entry of entries) {
    roll -= Math.max(0, entry.spawnWeight);
    if (roll <= 0) {
      return entry;
    }
  }
  return entries.at(-1) ?? null;
}

function arenaLimit(radius: number): { maxX: number; maxY: number } {
  return {
    maxX: Math.max(0, ARENA.halfWidth - radius),
    maxY: Math.max(0, ARENA.halfHeight - radius),
  };
}

function insideArena(x: number, y: number, radius: number): boolean {
  const limit = arenaLimit(radius);
  return x >= -limit.maxX && x <= limit.maxX && y >= -limit.maxY && y <= limit.maxY;
}

function minPlayerGap(state: GameState, enemyRadius: number): number {
  return state.player.radius + enemyRadius + SPAWN_CLEARANCE;
}

function farEnoughFromPlayer(state: GameState, x: number, y: number, enemyRadius: number): boolean {
  const gap = minPlayerGap(state, enemyRadius);
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  return dx * dx + dy * dy >= gap * gap;
}

function isSafeSpawn(state: GameState, x: number, y: number, radius: number): boolean {
  return insideArena(x, y, radius) && farEnoughFromPlayer(state, x, y, radius);
}

function farthestSafePoint(state: GameState, radius: number): { x: number; y: number } {
  const limit = arenaLimit(radius);
  const candidates = [
    { x: -limit.maxX, y: -limit.maxY },
    { x: limit.maxX, y: -limit.maxY },
    { x: -limit.maxX, y: limit.maxY },
    { x: limit.maxX, y: limit.maxY },
    { x: 0, y: 0 },
    { x: -limit.maxX, y: 0 },
    { x: limit.maxX, y: 0 },
    { x: 0, y: -limit.maxY },
    { x: 0, y: limit.maxY },
  ];

  let best = candidates[0] ?? { x: 0, y: 0 };
  let bestD2 = -1;
  let bestSafe = false;
  for (const point of candidates) {
    const dx = point.x - state.player.x;
    const dy = point.y - state.player.y;
    const d2 = dx * dx + dy * dy;
    const safe = isSafeSpawn(state, point.x, point.y, radius);
    if (safe && !bestSafe) {
      best = point;
      bestD2 = d2;
      bestSafe = true;
      continue;
    }
    if (safe === bestSafe && d2 > bestD2) {
      best = point;
      bestD2 = d2;
    }
  }
  return best;
}

function pickSafePosition(
  state: GameState,
  radius: number,
  minDist: number,
  maxDist: number,
): { x: number; y: number } {
  for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(minDist, maxDist);
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (isSafeSpawn(state, x, y, radius)) {
      return { x, y };
    }
  }

  for (let i = 0; i < SPAWN_SWEEP; i += 1) {
    const angle = (i / SPAWN_SWEEP) * Math.PI * 2;
    const x = state.player.x + Math.cos(angle) * minDist;
    const y = state.player.y + Math.sin(angle) * minDist;
    if (isSafeSpawn(state, x, y, radius)) {
      return { x, y };
    }
  }

  return farthestSafePoint(state, radius);
}

function tooCloseToRelay(state: GameState, x: number, y: number, minSeparation: number): boolean {
  const minSq = minSeparation * minSeparation;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || !isRelayEnemy(enemy)) {
      continue;
    }
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    if (dx * dx + dy * dy < minSq) {
      return true;
    }
  }
  return false;
}

function placeRelay(state: GameState): EnemyState {
  const def = requireEnemy(RELAY_ENEMY_ID);
  const support = def.support;
  const minDist = support?.spawnDistanceMin ?? 320;
  const maxDist = support?.spawnDistanceMax ?? 460;
  const minSeparation = support?.minRelaySeparation ?? 96;

  let fallbackX = state.player.x + minDist;
  let fallbackY = state.player.y;
  let fallbackScore = -1;

  for (let attempt = 0; attempt < 18; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(minDist, maxDist);
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (!isSafeSpawn(state, x, y, def.radius)) {
      continue;
    }

    const playerDist = Math.hypot(x - state.player.x, y - state.player.y);
    if (playerDist < minDist - 0.5 || playerDist > maxDist + 0.5) {
      continue;
    }

    let nearestRelay = Infinity;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || !isRelayEnemy(enemy)) {
        continue;
      }
      nearestRelay = Math.min(nearestRelay, Math.hypot(enemy.x - x, enemy.y - y));
    }
    if (nearestRelay > fallbackScore) {
      fallbackScore = nearestRelay;
      fallbackX = x;
      fallbackY = y;
    }
    if (!tooCloseToRelay(state, x, y, minSeparation)) {
      return spawnEnemy(state, RELAY_ENEMY_ID, x, y);
    }
  }

  if (!isSafeSpawn(state, fallbackX, fallbackY, def.radius)) {
    const safe = pickSafePosition(state, def.radius, minDist, maxDist);
    fallbackX = safe.x;
    fallbackY = safe.y;
  }
  return spawnEnemy(state, RELAY_ENEMY_ID, fallbackX, fallbackY);
}

function placeEnemyAtSafeDistance(
  state: GameState,
  enemyId: string,
  minDist: number,
  maxDist: number,
): EnemyState {
  if (enemyId === RELAY_ENEMY_ID) {
    return placeRelay(state);
  }
  const def = requireEnemy(enemyId);
  const point = pickSafePosition(state, def.radius, minDist, maxDist);
  return spawnEnemy(state, enemyId, point.x, point.y);
}

export function spawnEnemyNearPlayer(state: GameState, enemyId: string): EnemyState {
  if (enemyId === RELAY_ENEMY_ID) {
    return placeRelay(state);
  }

  const def = requireEnemy(enemyId);
  const safeDist = Math.max(168, minPlayerGap(state, def.radius));
  return placeEnemyAtSafeDistance(state, enemyId, safeDist, safeDist + 24);
}

function placePickedEnemy(state: GameState, director: SpawnDirectorDef, enemyId: string): void {
  placeEnemyAtSafeDistance(state, enemyId, director.spawnDistanceMin, director.spawnDistanceMax);
}

function buyMassEnemies(state: GameState, director: SpawnDirectorDef): void {
  let purchases = 0;
  while (purchases < director.maxPurchasesPerTick && state.enemies.length < MAX_ENEMIES) {
    if (state.pendingSpawnId) {
      const pending = typeById(director, state.pendingSpawnId);
      if (
        !pending ||
        pending.spawnClass !== "mass" ||
        !typeUnlocked(pending, state.timeMs) ||
        !underAliveCap(state, pending)
      ) {
        state.pendingSpawnId = null;
        state.massWaitSpawned = false;
      }
    }

    if (!state.pendingSpawnId) {
      const picked = pickWeightedType(state, eligibleTypes(state, director, "mass"));
      if (!picked) {
        return;
      }
      state.pendingSpawnId = picked.enemyId;
      state.massWaitSpawned = false;
    }

    const pending = typeById(director, state.pendingSpawnId);
    if (!pending) {
      return;
    }

    if (state.spawnBudget >= pending.budgetCost) {
      placePickedEnemy(state, director, pending.enemyId);
      state.spawnBudget -= pending.budgetCost;
      state.pendingSpawnId = null;
      state.massWaitSpawned = false;
      purchases += 1;
      continue;
    }

    if (state.massWaitSpawned) {
      return;
    }

    const cheaper = affordableTypes(eligibleTypes(state, director, "mass"), state.spawnBudget).filter(
      (entry) => entry.enemyId !== pending.enemyId && entry.budgetCost < pending.budgetCost,
    );
    const fallback = pickWeightedType(state, cheaper);
    if (!fallback) {
      return;
    }
    placePickedEnemy(state, director, fallback.enemyId);
    state.spawnBudget -= fallback.budgetCost;
    state.massWaitSpawned = true;
    purchases += 1;
  }
}

function buySpecialists(state: GameState, director: SpawnDirectorDef): void {
  let purchases = 0;
  while (purchases < director.maxPurchasesPerTick && state.enemies.length < MAX_ENEMIES) {
    const picked = pickWeightedType(
      state,
      affordableTypes(eligibleTypes(state, director, "specialist"), state.specialistBudget),
    );
    if (!picked) {
      return;
    }
    placePickedEnemy(state, director, picked.enemyId);
    state.specialistBudget -= picked.budgetCost;
    purchases += 1;
  }
}

function buyBackgroundEnemies(state: GameState, director: SpawnDirectorDef): void {
  buyMassEnemies(state, director);
  buySpecialists(state, director);
}

function pickFormation(state: GameState, director: SpawnDirectorDef): FormationDef | null {
  const available = director.formations.filter((formation) =>
    formation.members.every((member) => {
      const entry = director.types.find((type) => type.enemyId === member.enemyId);
      if (!entry) {
        return ENEMIES[member.enemyId] !== undefined;
      }
      return typeUnlocked(entry, state.timeMs);
    }),
  );
  if (available.length === 0) {
    return director.formations[0] ?? null;
  }
  return state.rng.pick(available);
}

function placeFormationMember(
  state: GameState,
  enemyId: string,
  originX: number,
  originY: number,
  spread: number,
): boolean {
  const def = requireEnemy(enemyId);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const offsetAngle = state.rng.range(0, Math.PI * 2);
    const offset = state.rng.range(0, spread);
    const x = originX + Math.cos(offsetAngle) * offset;
    const y = originY + Math.sin(offsetAngle) * offset;
    if (isSafeSpawn(state, x, y, def.radius)) {
      spawnEnemy(state, enemyId, x, y);
      return true;
    }
  }
  if (isSafeSpawn(state, originX, originY, def.radius)) {
    spawnEnemy(state, enemyId, originX, originY);
    return true;
  }
  return false;
}

export function spawnFormation(
  state: GameState,
  formation: FormationDef,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  const origin = pickSafePosition(
    state,
    16,
    director.spawnDistanceMin,
    director.spawnDistanceMax,
  );
  let spawned = 0;

  for (const member of formation.members) {
    for (let i = 0; i < member.count; i += 1) {
      if (!canPlaceEnemy(state, member.enemyId, director)) {
        return spawned;
      }
      if (placeFormationMember(state, member.enemyId, origin.x, origin.y, director.formationSpread)) {
        spawned += 1;
      }
    }
  }

  return spawned;
}

function maybeSpawnFormation(state: GameState, director: SpawnDirectorDef): void {
  if (state.timeMs < state.nextFormationMs) {
    return;
  }

  const formation = pickFormation(state, director);
  if (formation) {
    spawnFormation(state, formation, director);
    state.formationCount += 1;
  }
  state.nextFormationMs = state.timeMs + director.formationIntervalMs;
}

export function tickSpawnDirector(
  state: GameState,
  dt: number,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): void {
  state.spawnBudget = Math.min(
    director.maxBankedBudget,
    state.spawnBudget + budgetPerSecond(state.timeMs, director) * dt,
  );
  state.specialistBudget = Math.min(
    director.maxBankedSpecialistBudget,
    state.specialistBudget + specialistBudgetPerSecond(state.timeMs, director) * dt,
  );
  buyBackgroundEnemies(state, director);
  maybeSpawnFormation(state, director);
}
