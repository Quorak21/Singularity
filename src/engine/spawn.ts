import {
  ARENA,
  BIG_BOSS_ENEMY_ID,
  BIG_BOSS_RADIUS,
  BIG_BOSS_TIME_MS,
  ELITE_DAMAGE_MULTIPLIER,
  ELITE_HP_MULTIPLIER,
  ELITE_RADIUS_MULTIPLIER,
  ELITE_SPEED_MULTIPLIER,
  ELITE_XP_MULTIPLIER,
  ENEMIES,
  FORWARD_SPAWN_CHANCE,
  FORWARD_SPAWN_CONE_HALF_ANGLE,
  HUNTER_SPEED_VARIANCE,
  APOCALYPSE_MAX_ENEMIES,
  APOCALYPSE_MAX_PURCHASES_PER_TICK,
  APOCALYPSE_SPAWN_MULT,
  DEMON_ENEMY_ID,
  GOLDEN_MOB_ENEMY_ID,
  MAX_ENEMIES,
  MINI_BOSS_ENEMY_ID,
  MINI_BOSS_RADIUS,
  MINI_BOSS_TIME_MS,
  CHALLENGE_TERMINAL_SPAWN_MARGIN,
  CHALLENGE_TERMINAL_ZONE_RADIUS,
  RADIO_TOWER_CHARGE_RADIUS,
  RADIO_TOWER_SPAWN_MARGIN,
  RELAY_ENEMY_ID,
  RUN_DURATION_MS,
  SCRAP_DRONE_ENEMY_ID,
  SHOOTER_ENEMY_ID,
  SPAWN_DIRECTOR,
  eliteIntervalMs,
  enemyDamageMultiplier,
  enemyHpMultiplier,
  enemyRunXpMultiplier,
  isBossEnemyId,
} from "../data";
import type {
  EnemyDef,
  FormationDef,
  FormationScalePoint,
  SpawnBudgetPoint,
  SpawnClass,
  SpawnDirectorDef,
  SpawnTypeDef,
} from "../data/types";
import { clampEntityToArena } from "./arenaClamp";
import { nextEntityId } from "./ids";
import { bindBigBossRuntime, livingBigBoss } from "./boss";
import { bindMiniBossRuntime, livingMiniBoss } from "./miniboss";
import { isClearOfObstacles, resolveEntityAgainstObstacles } from "./obstacles";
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

export function enemySpawnRadius(defId: string, elite = false): number {
  const def = requireEnemy(defId);
  if (elite && def.canBeElite) {
    return def.radius * ELITE_RADIUS_MULTIPLIER;
  }
  return def.radius;
}

export function spawnEnemy(
  state: GameState,
  defId: string,
  x: number,
  y: number,
  elite = false,
): EnemyState {
  const def = requireEnemy(defId);
  const asElite = elite && def.canBeElite;
  const boss = isBossEnemyId(def.id) || def.id === DEMON_ENEMY_ID;
  const hpScale = enemyHpMultiplier(state.tier, state.timeMs, boss);
  const damageScale = enemyDamageMultiplier(state.tier, state.timeMs, boss);
  const runXpScale = enemyRunXpMultiplier(state.timeMs, boss);
  const hp = (asElite ? def.maxHp * ELITE_HP_MULTIPLIER : def.maxHp) * hpScale;
  let moveSpeed = asElite ? def.moveSpeed * ELITE_SPEED_MULTIPLIER : def.moveSpeed;
  if (def.id === SCRAP_DRONE_ENEMY_ID && moveSpeed > 0) {
    const variance = 1 + (state.rng.next() * 2 - 1) * HUNTER_SPEED_VARIANCE;
    moveSpeed *= variance;
  }
  const enemy: EnemyState = {
    id: nextEntityId(state),
    defId: def.id,
    x,
    y,
    hp,
    maxHp: hp,
    moveSpeed,
    contactDamage: (asElite ? def.contactDamage * ELITE_DAMAGE_MULTIPLIER : def.contactDamage) * damageScale,
    damageScale,
    radius: asElite ? def.radius * ELITE_RADIUS_MULTIPLIER : def.radius,
    xp: (asElite ? def.xp * ELITE_XP_MULTIPLIER : def.xp) * runXpScale,
    contactCooldownMs: 0,
    hitFlashMs: 0,
    telegraphMs: 0,
    fireCooldownMs: initialFireCooldownMs(def),
    aimX: x,
    aimY: y,
    aimLocked: false,
    supportBuffed: false,
    isElite: asElite,
    challengeMarked: false,
    fleeStuckMs: 0,
  };
  state.enemies.push(enemy);
  clampEntityToArena(enemy);
  resolveEntityAgainstObstacles(state, enemy);
  clampEntityToArena(enemy);
  enemy.aimX = enemy.x;
  enemy.aimY = enemy.y;
  if (def.id === MINI_BOSS_ENEMY_ID) {
    bindMiniBossRuntime(state, enemy);
  }
  if (def.id === BIG_BOSS_ENEMY_ID) {
    bindBigBossRuntime(state, enemy);
  }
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

function interpolateTimed(
  timeMs: number,
  points: ReadonlyArray<{ timeMs: number }>,
  read: (index: number) => number,
  fallback: number,
): number {
  if (points.length === 0) {
    return fallback;
  }
  const first = points[0];
  if (!first) {
    return fallback;
  }
  if (timeMs <= first.timeMs) {
    return read(0);
  }
  const lastIndex = points.length - 1;
  const last = points[lastIndex];
  if (!last) {
    return fallback;
  }
  if (timeMs >= last.timeMs) {
    return read(lastIndex);
  }
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const next = points[i];
    if (!prev || !next || timeMs > next.timeMs) {
      continue;
    }
    const span = Math.max(1, next.timeMs - prev.timeMs);
    const t = (timeMs - prev.timeMs) / span;
    return read(i - 1) + (read(i) - read(i - 1)) * t;
  }
  return read(lastIndex);
}

function curveValue(
  timeMs: number,
  curve: ReadonlyArray<SpawnBudgetPoint>,
  pick: (point: SpawnBudgetPoint) => number,
  fallback: number,
): number {
  return interpolateTimed(timeMs, curve, (index) => {
    const point = curve[index];
    return point ? pick(point) : fallback;
  }, fallback);
}

export function budgetPerSecond(timeMs: number, director: SpawnDirectorDef = SPAWN_DIRECTOR): number {
  if (director.budgetCurve.length > 0) {
    return curveValue(timeMs, director.budgetCurve, (point) => point.massPerSecond, director.budgetPerSecondStart);
  }
  return rampValue(timeMs, director.budgetRampMs, director.budgetPerSecondStart, director.budgetPerSecondEnd);
}

export function specialistBudgetPerSecond(
  timeMs: number,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  if (director.budgetCurve.length > 0) {
    return curveValue(
      timeMs,
      director.budgetCurve,
      (point) => point.specialistPerSecond,
      director.specialistBudgetPerSecondStart,
    );
  }
  return rampValue(
    timeMs,
    director.budgetRampMs,
    director.specialistBudgetPerSecondStart,
    director.specialistBudgetPerSecondEnd,
  );
}

export function formationIntervalMs(timeMs: number, director: SpawnDirectorDef = SPAWN_DIRECTOR): number {
  return rampValue(timeMs, RUN_DURATION_MS, director.formationIntervalMs, director.formationIntervalEndMs);
}

function scaleCount(
  timeMs: number,
  scale: ReadonlyArray<FormationScalePoint>,
  pick: (point: FormationScalePoint) => number,
): number {
  const value = interpolateTimed(timeMs, scale, (index) => {
    const point = scale[index];
    return point ? pick(point) : 0;
  }, 0);
  return Math.max(0, Math.round(value));
}

export function formationHunterCount(formation: FormationDef, timeMs: number): number {
  return scaleCount(timeMs, formation.scale, (point) => point.hunterCount);
}

export function formationShooterCount(formation: FormationDef, timeMs: number): number {
  return scaleCount(timeMs, formation.scale, (point) => point.shooterCount);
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

function apocalypseActive(state: GameState): boolean {
  return state.activeJokers.some((joker) => joker.id === "apocalypse" && joker.remainingMs > 0);
}

export function currentEnemyCap(state: GameState): number {
  return apocalypseActive(state) ? APOCALYPSE_MAX_ENEMIES : MAX_ENEMIES;
}

function capEnemyCount(state: GameState): number {
  let count = 0;
  for (const enemy of state.enemies) {
    if (enemy.defId !== DEMON_ENEMY_ID && enemy.defId !== GOLDEN_MOB_ENEMY_ID && !enemy.challengeMarked) {
      count += 1;
    }
  }
  return count;
}

function spawnPurchasesPerTick(state: GameState, director: SpawnDirectorDef): number {
  return apocalypseActive(state) ? APOCALYPSE_MAX_PURCHASES_PER_TICK : director.maxPurchasesPerTick;
}

function canPlaceEnemy(state: GameState, enemyId: string, director: SpawnDirectorDef): boolean {
  if (capEnemyCount(state) >= currentEnemyCap(state)) {
    return false;
  }
  const entry = director.types.find((type) => type.enemyId === enemyId);
  if (!entry) {
    return countAlive(state, enemyId) < currentEnemyCap(state);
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

function clearOfRadioTowerZones(state: GameState, x: number, y: number): boolean {
  const minDist = RADIO_TOWER_CHARGE_RADIUS + RADIO_TOWER_SPAWN_MARGIN;
  const minSq = minDist * minDist;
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
  return true;
}

function clearOfChallengeTerminalZones(state: GameState, x: number, y: number): boolean {
  const minDist = CHALLENGE_TERMINAL_ZONE_RADIUS + CHALLENGE_TERMINAL_SPAWN_MARGIN;
  const minSq = minDist * minDist;
  for (const terminal of state.challengeTerminals) {
    if (terminal.activated || terminal.fadeOutMs > 0) {
      continue;
    }
    const dx = x - terminal.x;
    const dy = y - terminal.y;
    if (dx * dx + dy * dy < minSq) {
      return false;
    }
  }
  return true;
}

function isSafeSpawn(state: GameState, x: number, y: number, radius: number): boolean {
  return (
    insideArena(x, y, radius) &&
    farEnoughFromPlayer(state, x, y, radius) &&
    isClearOfObstacles(state, x, y, radius) &&
    clearOfRadioTowerZones(state, x, y) &&
    clearOfChallengeTerminalZones(state, x, y)
  );
}

export function isSafeEnemySpawn(state: GameState, x: number, y: number, radius: number): boolean {
  return isSafeSpawn(state, x, y, radius);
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
  const consider = (point: { x: number; y: number }): void => {
    const dx = point.x - state.player.x;
    const dy = point.y - state.player.y;
    const d2 = dx * dx + dy * dy;
    const safe = isSafeSpawn(state, point.x, point.y, radius);
    if (safe && !bestSafe) {
      best = point;
      bestD2 = d2;
      bestSafe = true;
      return;
    }
    if (safe === bestSafe && d2 > bestD2) {
      best = point;
      bestD2 = d2;
    }
  };

  for (const point of candidates) {
    consider(point);
  }
  if (!bestSafe) {
    const steps = 8;
    for (let iy = 0; iy <= steps; iy += 1) {
      for (let ix = 0; ix <= steps; ix += 1) {
        consider({
          x: -limit.maxX + ((limit.maxX * 2) * ix) / steps,
          y: -limit.maxY + ((limit.maxY * 2) * iy) / steps,
        });
      }
    }
  }
  return best;
}

function playerMoveHeading(state: GameState): { x: number; y: number } | null {
  const len = Math.hypot(state.player.lastMoveX, state.player.lastMoveY);
  if (len <= 1e-6) {
    return null;
  }
  return { x: state.player.lastMoveX / len, y: state.player.lastMoveY / len };
}

function pickForwardPosition(
  state: GameState,
  radius: number,
  minDist: number,
  maxDist: number,
): { x: number; y: number } | null {
  const heading = playerMoveHeading(state);
  if (!heading) {
    return null;
  }
  const base = Math.atan2(heading.y, heading.x);
  for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt += 1) {
    const angle = base + state.rng.range(-FORWARD_SPAWN_CONE_HALF_ANGLE, FORWARD_SPAWN_CONE_HALF_ANGLE);
    const dist = state.rng.range(minDist, maxDist);
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (isSafeSpawn(state, x, y, radius)) {
      return { x, y };
    }
  }
  return null;
}

function pickSafePosition(
  state: GameState,
  radius: number,
  minDist: number,
  maxDist: number,
  biasForward = false,
): { x: number; y: number } {
  if (biasForward && state.rng.next() < FORWARD_SPAWN_CHANCE) {
    const forward = pickForwardPosition(state, radius, minDist, maxDist);
    if (forward) {
      return forward;
    }
  }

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

  const fallback = farthestSafePoint(state, radius);
  return fallback;
}

function pickSafePositionOrNull(
  state: GameState,
  radius: number,
  minDist: number,
  maxDist: number,
  biasForward = false,
): { x: number; y: number } | null {
  const point = pickSafePosition(state, radius, minDist, maxDist, biasForward);
  if (!isSafeSpawn(state, point.x, point.y, radius)) {
    return null;
  }
  return point;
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

function placeRelay(state: GameState): EnemyState | null {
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
    const safe = pickSafePositionOrNull(state, def.radius, minDist, maxDist);
    if (!safe) {
      return null;
    }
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
  elite = false,
  biasForward = false,
): EnemyState | null {
  if (enemyId === RELAY_ENEMY_ID) {
    return placeRelay(state);
  }
  const radius = enemySpawnRadius(enemyId, elite);
  const point = pickSafePositionOrNull(state, radius, minDist, maxDist, biasForward);
  if (!point) {
    return null;
  }
  return spawnEnemy(state, enemyId, point.x, point.y, elite);
}

export function spawnEnemyNearPlayer(state: GameState, enemyId: string): EnemyState {
  if (enemyId === RELAY_ENEMY_ID) {
    const relay = placeRelay(state);
    if (relay) {
      return relay;
    }
  } else {
    const def = requireEnemy(enemyId);
    const safeDist = Math.max(168, minPlayerGap(state, def.radius));
    const placed = placeEnemyAtSafeDistance(state, enemyId, safeDist, safeDist + 24);
    if (placed) {
      return placed;
    }
  }
  const def = requireEnemy(enemyId);
  const fallback = farthestSafePoint(state, def.radius);
  return spawnEnemy(state, enemyId, fallback.x, fallback.y);
}

export function spawnElite(state: GameState, enemyId: string, x: number, y: number): EnemyState | null {
  const def = requireEnemy(enemyId);
  if (!def.canBeElite) {
    return null;
  }
  return spawnEnemy(state, enemyId, x, y, true);
}

export function spawnMiniBoss(state: GameState, x: number, y: number): EnemyState | null {
  const living = livingMiniBoss(state);
  if (living) {
    return living;
  }
  const enemy = spawnEnemy(state, MINI_BOSS_ENEMY_ID, x, y, false);
  state.miniBossSpawned = true;
  return enemy;
}

export function spawnMiniBossNearPlayer(state: GameState): EnemyState | null {
  const living = livingMiniBoss(state);
  if (living) {
    return living;
  }
  const radius = MINI_BOSS_RADIUS;
  const minDist = Math.max(SPAWN_DIRECTOR.spawnDistanceMin, minPlayerGap(state, radius));
  const maxDist = Math.max(minDist + 24, SPAWN_DIRECTOR.spawnDistanceMax);
  const point = pickSafePositionOrNull(state, radius, minDist, maxDist);
  if (point) {
    return spawnMiniBoss(state, point.x, point.y);
  }
  const fallback = farthestSafePoint(state, radius);
  if (!isSafeSpawn(state, fallback.x, fallback.y, radius)) {
    return null;
  }
  return spawnMiniBoss(state, fallback.x, fallback.y);
}

export function maybeSpawnMiniBoss(state: GameState): boolean {
  if (state.miniBossSpawned || state.timeMs < MINI_BOSS_TIME_MS) {
    return false;
  }
  if (livingMiniBoss(state)) {
    state.miniBossSpawned = true;
    return false;
  }
  return spawnMiniBossNearPlayer(state) !== null;
}

export function spawnBigBoss(state: GameState, x: number, y: number): EnemyState | null {
  const living = livingBigBoss(state);
  if (living) {
    return living;
  }
  const enemy = spawnEnemy(state, BIG_BOSS_ENEMY_ID, x, y, false);
  state.bigBossSpawned = true;
  return enemy;
}

export function spawnBigBossNearPlayer(state: GameState): EnemyState | null {
  const living = livingBigBoss(state);
  if (living) {
    return living;
  }
  const radius = BIG_BOSS_RADIUS;
  const minDist = Math.max(SPAWN_DIRECTOR.spawnDistanceMin, minPlayerGap(state, radius));
  const maxDist = Math.max(minDist + 24, SPAWN_DIRECTOR.spawnDistanceMax);
  const point = pickSafePositionOrNull(state, radius, minDist, maxDist);
  if (point) {
    return spawnBigBoss(state, point.x, point.y);
  }
  const fallback = farthestSafePoint(state, radius);
  if (!isSafeSpawn(state, fallback.x, fallback.y, radius)) {
    return null;
  }
  return spawnBigBoss(state, fallback.x, fallback.y);
}

export function maybeSpawnBigBoss(state: GameState): boolean {
  if (state.bigBossSpawned || state.timeMs + 0.5 < BIG_BOSS_TIME_MS) {
    return false;
  }
  if (livingBigBoss(state)) {
    state.bigBossSpawned = true;
    return false;
  }
  return spawnBigBossNearPlayer(state) !== null;
}

export function spawnEliteNearPlayer(state: GameState, enemyId: string): EnemyState | null {
  const def = requireEnemy(enemyId);
  if (!def.canBeElite) {
    return null;
  }
  const radius = enemySpawnRadius(enemyId, true);
  const safeDist = Math.max(168, minPlayerGap(state, radius));
  const placed = placeEnemyAtSafeDistance(state, enemyId, safeDist, safeDist + 24, true);
  if (placed) {
    return placed;
  }
  const fallback = farthestSafePoint(state, radius);
  if (!isSafeSpawn(state, fallback.x, fallback.y, radius)) {
    return null;
  }
  return spawnEnemy(state, enemyId, fallback.x, fallback.y, true);
}

function eligibleEliteIds(state: GameState, director: SpawnDirectorDef): Array<string> {
  const ids: Array<string> = [];
  for (const entry of director.types) {
    if (entry.spawnClass !== "mass" || !typeUnlocked(entry, state.timeMs)) {
      continue;
    }
    const def = ENEMIES[entry.enemyId];
    if (!def?.canBeElite) {
      continue;
    }
    ids.push(entry.enemyId);
  }
  return ids;
}

function trySpawnPeriodicElite(state: GameState, director: SpawnDirectorDef): boolean {
  if (capEnemyCount(state) >= currentEnemyCap(state)) {
    return false;
  }
  const eligible = eligibleEliteIds(state, director);
  if (eligible.length === 0) {
    return false;
  }
  const enemyId = state.rng.pick(eligible);
  const placed = placeEnemyAtSafeDistance(
    state,
    enemyId,
    director.spawnDistanceMin,
    director.spawnDistanceMax,
    true,
  );
  if (!placed) {
    return false;
  }
  state.eliteCount += 1;
  return true;
}

function maybeSpawnElite(state: GameState, director: SpawnDirectorDef): void {
  if (state.timeMs < state.nextEliteMs) {
    return;
  }
  if (!trySpawnPeriodicElite(state, director)) {
    return;
  }
  state.nextEliteMs = state.timeMs + eliteIntervalMs(state.timeMs);
}

function placePickedEnemy(state: GameState, director: SpawnDirectorDef, enemyId: string): boolean {
  return (
    placeEnemyAtSafeDistance(
      state,
      enemyId,
      director.spawnDistanceMin,
      director.spawnDistanceMax,
      false,
      true,
    ) !== null
  );
}

function buyMassEnemies(state: GameState, director: SpawnDirectorDef): void {
  let purchases = 0;
  while (purchases < spawnPurchasesPerTick(state, director) && capEnemyCount(state) < currentEnemyCap(state)) {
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
      if (!placePickedEnemy(state, director, pending.enemyId)) {
        return;
      }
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
    if (!placePickedEnemy(state, director, fallback.enemyId)) {
      return;
    }
    state.spawnBudget -= fallback.budgetCost;
    state.massWaitSpawned = true;
    purchases += 1;
  }
}

function buySpecialists(state: GameState, director: SpawnDirectorDef): void {
  let purchases = 0;
  while (purchases < spawnPurchasesPerTick(state, director) && capEnemyCount(state) < currentEnemyCap(state)) {
    const picked = pickWeightedType(
      state,
      affordableTypes(eligibleTypes(state, director, "specialist"), state.specialistBudget),
    );
    if (!picked) {
      return;
    }
    if (!placePickedEnemy(state, director, picked.enemyId)) {
      return;
    }
    state.specialistBudget -= picked.budgetCost;
    purchases += 1;
  }
}

function buyBackgroundEnemies(state: GameState, director: SpawnDirectorDef): void {
  buyMassEnemies(state, director);
  buySpecialists(state, director);
}

function formationTypesReady(state: GameState, director: SpawnDirectorDef, formation: FormationDef): boolean {
  if (state.timeMs < formation.unlockTimeMs) {
    return false;
  }
  if (formationShooterCount(formation, state.timeMs) > 0) {
    const shooter = typeById(director, SHOOTER_ENEMY_ID);
    if (shooter && !typeUnlocked(shooter, state.timeMs)) {
      return false;
    }
  }
  return ENEMIES[SCRAP_DRONE_ENEMY_ID] !== undefined;
}

function pickFormation(state: GameState, director: SpawnDirectorDef): FormationDef | null {
  const available = director.formations.filter((formation) => formationTypesReady(state, director, formation));
  if (available.length === 0) {
    return null;
  }
  return state.rng.pick(available);
}

function trySpawnSafeEnemy(state: GameState, enemyId: string, x: number, y: number): boolean {
  const def = requireEnemy(enemyId);
  if (!isSafeSpawn(state, x, y, def.radius)) {
    return false;
  }
  spawnEnemy(state, enemyId, x, y);
  return true;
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
    if (trySpawnSafeEnemy(state, enemyId, x, y)) {
      return true;
    }
  }
  if (trySpawnSafeEnemy(state, enemyId, originX, originY)) {
    return true;
  }
  const minDist = minPlayerGap(state, def.radius);
  const fallback = pickSafePositionOrNull(state, def.radius, minDist, minDist + spread);
  if (!fallback) {
    return false;
  }
  return trySpawnSafeEnemy(state, enemyId, fallback.x, fallback.y);
}

function spawnClusterMembers(
  state: GameState,
  director: SpawnDirectorDef,
  enemyId: string,
  count: number,
  originX: number,
  originY: number,
): number {
  let spawned = 0;
  for (let i = 0; i < count; i += 1) {
    if (!canPlaceEnemy(state, enemyId, director)) {
      return spawned;
    }
    if (placeFormationMember(state, enemyId, originX, originY, director.formationSpread)) {
      spawned += 1;
    }
  }
  return spawned;
}

function spawnClusterFormation(
  state: GameState,
  director: SpawnDirectorDef,
  hunterCount: number,
): number {
  const origin = pickSafePositionOrNull(state, 16, director.spawnDistanceMin, director.spawnDistanceMax);
  if (!origin) {
    return 0;
  }
  return spawnClusterMembers(state, director, SCRAP_DRONE_ENEMY_ID, hunterCount, origin.x, origin.y);
}

function spawnRingFormation(
  state: GameState,
  director: SpawnDirectorDef,
  formation: FormationDef,
  hunterCount: number,
): number {
  const def = requireEnemy(SCRAP_DRONE_ENEMY_ID);
  const ringRadius = Math.max(formation.ringRadius ?? director.spawnDistanceMin, minPlayerGap(state, def.radius));
  const startAngle = state.rng.range(0, Math.PI * 2);
  let spawned = 0;

  for (let i = 0; i < hunterCount; i += 1) {
    if (!canPlaceEnemy(state, SCRAP_DRONE_ENEMY_ID, director)) {
      return spawned;
    }
    const angle = startAngle + (i / Math.max(1, hunterCount)) * Math.PI * 2;
    const x = state.player.x + Math.cos(angle) * ringRadius;
    const y = state.player.y + Math.sin(angle) * ringRadius;
    if (trySpawnSafeEnemy(state, SCRAP_DRONE_ENEMY_ID, x, y)) {
      spawned += 1;
      continue;
    }

    const resampled = pickSafePositionOrNull(state, def.radius, ringRadius, ringRadius + 36);
    if (resampled && trySpawnSafeEnemy(state, SCRAP_DRONE_ENEMY_ID, resampled.x, resampled.y)) {
      spawned += 1;
    }
  }

  return spawned;
}

function pickSquadSpecialist(state: GameState, director: SpawnDirectorDef): string | null {
  const eligible = eligibleTypes(state, director, "specialist");
  const picked = pickWeightedType(state, eligible);
  return picked?.enemyId ?? null;
}

function spawnSquadFormation(
  state: GameState,
  director: SpawnDirectorDef,
  formation: FormationDef,
): number {
  const origin = pickSafePositionOrNull(state, 16, director.spawnDistanceMin, director.spawnDistanceMax);
  if (!origin) {
    return 0;
  }

  let spawned = spawnClusterMembers(
    state,
    director,
    SCRAP_DRONE_ENEMY_ID,
    formationHunterCount(formation, state.timeMs),
    origin.x,
    origin.y,
  );
  spawned += spawnClusterMembers(
    state,
    director,
    SHOOTER_ENEMY_ID,
    formationShooterCount(formation, state.timeMs),
    origin.x,
    origin.y,
  );

  const specialistUnlock = formation.specialistUnlockTimeMs;
  if (specialistUnlock !== undefined && state.timeMs >= specialistUnlock) {
    const specialistId = pickSquadSpecialist(state, director);
    if (specialistId && canPlaceEnemy(state, specialistId, director)) {
      if (placeFormationMember(state, specialistId, origin.x, origin.y, director.formationSpread)) {
        spawned += 1;
      }
    }
  }

  return spawned;
}

export function spawnFormation(
  state: GameState,
  formation: FormationDef,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  if (formation.kind === "ring") {
    return spawnRingFormation(state, director, formation, formationHunterCount(formation, state.timeMs));
  }
  if (formation.kind === "squad") {
    return spawnSquadFormation(state, director, formation);
  }
  return spawnClusterFormation(state, director, formationHunterCount(formation, state.timeMs));
}

export function spawnFormationById(
  state: GameState,
  formationId: string,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): number {
  const formation = director.formations.find((entry) => entry.id === formationId);
  if (!formation) {
    return 0;
  }
  return spawnFormation(state, formation, director);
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
  state.nextFormationMs = state.timeMs + formationIntervalMs(state.timeMs, director);
}

export function tickSpawnDirector(
  state: GameState,
  dt: number,
  director: SpawnDirectorDef = SPAWN_DIRECTOR,
): void {
  const spawnFactor = apocalypseActive(state) ? APOCALYPSE_SPAWN_MULT : 1;
  state.spawnBudget = Math.min(
    director.maxBankedBudget * spawnFactor,
    state.spawnBudget + budgetPerSecond(state.timeMs, director) * spawnFactor * dt,
  );
  state.specialistBudget = Math.min(
    director.maxBankedSpecialistBudget * spawnFactor,
    state.specialistBudget + specialistBudgetPerSecond(state.timeMs, director) * spawnFactor * dt,
  );
  buyBackgroundEnemies(state, director);
  maybeSpawnFormation(state, director);
  maybeSpawnElite(state, director);
}
