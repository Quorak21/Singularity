import { ARENA, ENEMIES, MAX_ENEMIES, RELAY_ENEMY_ID, SPAWN_DIRECTOR } from "../data";
import type { EnemyDef, FormationDef, SpawnClass, SpawnDirectorDef, SpawnTypeDef } from "../data/types";
import { clamp } from "./math";
import { isRelayEnemy } from "./support";
import type { EnemyState, GameState } from "./types";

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

function spawnAroundPlayer(
  state: GameState,
  enemyId: string,
  angle: number,
  distance: number,
): EnemyState {
  return spawnEnemy(
    state,
    enemyId,
    state.player.x + Math.cos(angle) * distance,
    state.player.y + Math.sin(angle) * distance,
  );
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
    if (!insideArena(x, y, def.radius)) {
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

  if (!insideArena(fallbackX, fallbackY, def.radius)) {
    const limit = arenaLimit(def.radius);
    fallbackX = clamp(fallbackX, -limit.maxX, limit.maxX);
    fallbackY = clamp(fallbackY, -limit.maxY, limit.maxY);
  }
  return spawnEnemy(state, RELAY_ENEMY_ID, fallbackX, fallbackY);
}

export function spawnEnemyNearPlayer(state: GameState, enemyId: string): EnemyState {
  if (enemyId === RELAY_ENEMY_ID) {
    return placeRelay(state);
  }

  const def = requireEnemy(enemyId);
  const safeDist = Math.max(168, state.player.radius + def.radius + 72);
  const angle = state.rng.range(0, Math.PI * 2);
  return spawnEnemy(
    state,
    enemyId,
    state.player.x + Math.cos(angle) * safeDist,
    state.player.y + Math.sin(angle) * safeDist,
  );
}

function placePickedEnemy(state: GameState, director: SpawnDirectorDef, enemyId: string): void {
  if (enemyId === RELAY_ENEMY_ID) {
    placeRelay(state);
    return;
  }
  const angle = state.rng.range(0, Math.PI * 2);
  const dist = state.rng.range(director.spawnDistanceMin, director.spawnDistanceMax);
  spawnAroundPlayer(state, enemyId, angle, dist);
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
      }
    }

    if (!state.pendingSpawnId) {
      const picked = pickWeightedType(state, eligibleTypes(state, director, "mass"));
      if (!picked) {
        return;
      }
      state.pendingSpawnId = picked.enemyId;
    }

    const pending = typeById(director, state.pendingSpawnId);
    if (!pending || state.spawnBudget < pending.budgetCost) {
      return;
    }

    placePickedEnemy(state, director, pending.enemyId);
    state.spawnBudget -= pending.budgetCost;
    state.pendingSpawnId = null;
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

export function spawnFormation(
  state: GameState,
  formation: FormationDef,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  const sideAngle = state.rng.range(0, Math.PI * 2);
  const dist = state.rng.range(director.spawnDistanceMin, director.spawnDistanceMax);
  const originX = state.player.x + Math.cos(sideAngle) * dist;
  const originY = state.player.y + Math.sin(sideAngle) * dist;
  let spawned = 0;

  for (const member of formation.members) {
    for (let i = 0; i < member.count; i += 1) {
      if (!canPlaceEnemy(state, member.enemyId, director)) {
        return spawned;
      }
      const offsetAngle = state.rng.range(0, Math.PI * 2);
      const offset = state.rng.range(0, director.formationSpread);
      spawnEnemy(
        state,
        member.enemyId,
        originX + Math.cos(offsetAngle) * offset,
        originY + Math.sin(offsetAngle) * offset,
      );
      spawned += 1;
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
