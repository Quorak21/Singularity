import {
  ARENA,
  CHALLENGE_CHEST_DURATION_MS,
  CHALLENGE_CHEST_INTERACT_RADIUS,
  CHALLENGE_CHEST_RADIUS,
  CHALLENGE_CHEST_SPAWN_MAX_DIST,
  CHALLENGE_CHEST_SPAWN_MIN_DIST,
  CHALLENGE_GOLDEN_SPAWN_MAX_DIST,
  CHALLENGE_GOLDEN_SPAWN_MIN_DIST,
  CHALLENGE_HORDE_COUNT_MAX,
  CHALLENGE_HORDE_COUNT_MIN,
  CHALLENGE_HORDE_SPAWN_MAX_DIST,
  CHALLENGE_HORDE_SPAWN_MIN_DIST,
  CHALLENGE_IDS,
  CHALLENGE_OBJECT_POOL,
  CHALLENGE_SCRAP_BASE,
  CHALLENGE_SCRAP_PACKETS,
  CHALLENGE_TERMINAL_BODY_RADIUS,
  CHALLENGE_TERMINAL_FADE_OUT_MS,
  CHALLENGE_TERMINAL_INTERACT_RADIUS,
  CHALLENGE_TERMINAL_INTERVAL_MS,
  CHALLENGE_TERMINAL_MAX_UNUSED,
  CHALLENGE_TERMINAL_MIN_SEPARATION,
  CHALLENGE_TERMINAL_NEAR_PLAYER_DIST,
  CHALLENGE_TERMINAL_PLACE_ATTEMPTS,
  CHALLENGE_TERMINAL_SPAWN_MAX_DIST,
  CHALLENGE_TERMINAL_SPAWN_MIN_DIST,
  CHALLENGE_TERMINAL_TOAST_LIFE_MS,
  CHALLENGE_TERMINAL_WALL_MARGIN,
  CHALLENGE_TERMINAL_ZONE_RADIUS,
  CHALLENGE_BANNER_MS,
  GOLDEN_MOB_ENEMY_ID,
  MAP_STRUCTURE_CLEARANCE,
  SCRAP_DRONE_ENEMY_ID,
  challengeDef,
  enemyScrapMultiplier,
  nextChallengeId,
  nextChallengeTerminalBossWindowResumeMs,
  scaledScrapAmount,
  challengeTerminalOverlapsBossWindow,
} from "../data";
import type { ChallengeId } from "../data";
import { circlesOverlap } from "./collision";
import { findNearestChestInRange, grantRunObject } from "./chests";
import { spawnChestOpenFx } from "./fx";
import { nextEntityId } from "./ids";
import { distSq } from "./math";
import { hasClearObstaclePath, isClearOfObstacles } from "./obstacles";
import { queueSfx } from "./sfx";
import { spawnScrapBurst } from "./scrapBurst";
import { isSafeEnemySpawn, spawnEnemy } from "./spawn";
import type {
  ActiveChallenge,
  ChallengeTerminal,
  EphemeralChest,
  EnemyState,
  GameState,
} from "./types";

function terminalCenterLimit(): { maxX: number; maxY: number } {
  const inset = CHALLENGE_TERMINAL_WALL_MARGIN + CHALLENGE_TERMINAL_BODY_RADIUS;
  return {
    maxX: Math.max(0, ARENA.halfWidth - inset),
    maxY: Math.max(0, ARENA.halfHeight - inset),
  };
}

export function isChallengeTerminalInsideArena(x: number, y: number): boolean {
  const limit = terminalCenterLimit();
  return x >= -limit.maxX && x <= limit.maxX && y >= -limit.maxY && y <= limit.maxY;
}

function isTerminalUnused(terminal: ChallengeTerminal): boolean {
  return !terminal.activated;
}

export function countUnusedChallengeTerminals(state: GameState): number {
  let count = 0;
  for (const terminal of state.challengeTerminals) {
    if (isTerminalUnused(terminal)) {
      count += 1;
    }
  }
  return count;
}

export function isPlayerInChallengeTerminalRange(
  state: GameState,
  terminal: ChallengeTerminal,
): boolean {
  if (
    !circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius + CHALLENGE_TERMINAL_INTERACT_RADIUS,
      terminal.x,
      terminal.y,
      terminal.bodyRadius,
    )
  ) {
    return false;
  }
  return hasClearObstaclePath(
    state.obstacles,
    state.player.x,
    state.player.y,
    terminal.x,
    terminal.y,
  );
}

export function isPlayerInEphemeralChestRange(state: GameState, chest: EphemeralChest): boolean {
  if (chest.fadeOutMs > 0) {
    return false;
  }
  if (
    !circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius + CHALLENGE_CHEST_INTERACT_RADIUS,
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

function farEnoughFromTerminals(state: GameState, x: number, y: number): boolean {
  const minSq = CHALLENGE_TERMINAL_MIN_SEPARATION * CHALLENGE_TERMINAL_MIN_SEPARATION;
  for (const terminal of state.challengeTerminals) {
    const dx = x - terminal.x;
    const dy = y - terminal.y;
    if (dx * dx + dy * dy < minSq) {
      return false;
    }
  }
  for (const tower of state.radioTowers) {
    const dx = x - tower.x;
    const dy = y - tower.y;
    if (dx * dx + dy * dy < minSq) {
      return false;
    }
  }
  const clearSq = MAP_STRUCTURE_CLEARANCE * MAP_STRUCTURE_CLEARANCE;
  for (const chest of state.chests) {
    const dx = x - chest.x;
    const dy = y - chest.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  return true;
}

export function challengeTerminalPlacementValid(state: GameState, x: number, y: number): boolean {
  if (!isChallengeTerminalInsideArena(x, y)) {
    return false;
  }
  if (!isClearOfObstacles(state, x, y, CHALLENGE_TERMINAL_BODY_RADIUS)) {
    return false;
  }
  return farEnoughFromTerminals(state, x, y);
}

function pickAroundPlayer(
  state: GameState,
  minDist: number,
  maxDist: number,
  valid: (x: number, y: number) => boolean,
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < CHALLENGE_TERMINAL_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(minDist, maxDist);
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (!valid(x, y)) {
      continue;
    }
    const placedDist = Math.hypot(x - state.player.x, y - state.player.y);
    if (placedDist >= minDist && placedDist <= maxDist) {
      return { x, y };
    }
  }
  return null;
}

function pickChallengeTerminalPosition(
  state: GameState,
  minDist: number,
  maxDist: number,
): { x: number; y: number } | null {
  const around = pickAroundPlayer(state, minDist, maxDist, (x, y) =>
    challengeTerminalPlacementValid(state, x, y),
  );
  if (around) {
    return around;
  }

  const limit = terminalCenterLimit();
  const steps = 8;
  for (let iy = 0; iy <= steps; iy += 1) {
    for (let ix = 0; ix <= steps; ix += 1) {
      const x = -limit.maxX + ((limit.maxX * 2) * ix) / steps;
      const y = -limit.maxY + ((limit.maxY * 2) * iy) / steps;
      if (!challengeTerminalPlacementValid(state, x, y)) {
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

function pushChallengeTerminal(state: GameState, x: number, y: number): ChallengeTerminal {
  const terminal: ChallengeTerminal = {
    id: nextEntityId(state),
    x,
    y,
    bodyRadius: CHALLENGE_TERMINAL_BODY_RADIUS,
    zoneRadius: CHALLENGE_TERMINAL_ZONE_RADIUS,
    ageMs: 0,
    fadeOutMs: 0,
    activated: false,
  };
  state.challengeTerminals.push(terminal);
  return terminal;
}

export function spawnChallengeTerminal(state: GameState): ChallengeTerminal | null {
  if (countUnusedChallengeTerminals(state) >= CHALLENGE_TERMINAL_MAX_UNUSED) {
    return null;
  }
  const position = pickChallengeTerminalPosition(
    state,
    CHALLENGE_TERMINAL_SPAWN_MIN_DIST,
    CHALLENGE_TERMINAL_SPAWN_MAX_DIST,
  );
  if (!position) {
    return null;
  }
  return pushChallengeTerminal(state, position.x, position.y);
}

export function spawnChallengeTerminalNearPlayer(state: GameState): ChallengeTerminal | null {
  if (state.status !== "playing" && state.status !== "paused") {
    return null;
  }
  if (countUnusedChallengeTerminals(state) >= CHALLENGE_TERMINAL_MAX_UNUSED) {
    return null;
  }
  const near = pickChallengeTerminalPosition(
    state,
    CHALLENGE_TERMINAL_NEAR_PLAYER_DIST,
    CHALLENGE_TERMINAL_NEAR_PLAYER_DIST + 80,
  );
  if (near) {
    return pushChallengeTerminal(state, near.x, near.y);
  }
  return spawnChallengeTerminal(state);
}

export function cycleForcedChallenge(state: GameState): ChallengeId | null {
  if (state.status !== "playing" && state.status !== "paused") {
    return state.forcedChallengeId;
  }
  state.forcedChallengeId = nextChallengeId(state.forcedChallengeId);
  return state.forcedChallengeId;
}

function pickChallengeRewardId(state: GameState): string | null {
  const pool = CHALLENGE_OBJECT_POOL;
  if (pool.length === 0) {
    return null;
  }
  if (pool.length === 1) {
    return pool[0] ?? null;
  }
  return state.rng.pick(pool);
}

function grantChallengeScraps(state: GameState): void {
  const multiplier = enemyScrapMultiplier(state.tier, state.timeMs, false);
  const total = scaledScrapAmount(CHALLENGE_SCRAP_BASE, multiplier);
  spawnScrapBurst(state, total, CHALLENGE_SCRAP_PACKETS, 22, 8, 2);
}

function showChallengeBanner(state: GameState, kind: "success" | "fail"): void {
  state.challengeBanner = kind;
  state.challengeBannerMs = CHALLENGE_BANNER_MS;
}

function livingMarkedCount(state: GameState): number {
  let count = 0;
  for (const enemy of state.enemies) {
    if (enemy.challengeMarked && enemy.hp > 0) {
      count += 1;
    }
  }
  return count;
}

function findEnemyById(state: GameState, id: number): EnemyState | null {
  for (const enemy of state.enemies) {
    if (enemy.id === id && enemy.hp > 0) {
      return enemy;
    }
  }
  return null;
}

function unmarkChallengeEnemies(state: GameState): void {
  for (const enemy of state.enemies) {
    enemy.challengeMarked = false;
  }
}

function despawnGoldenMob(state: GameState, enemyId: number): void {
  state.enemies = state.enemies.filter((enemy) => enemy.id !== enemyId);
}

function fadeEphemeralChest(state: GameState): void {
  const chest = state.ephemeralChest;
  if (!chest) {
    return;
  }
  chest.fadeOutMs = CHALLENGE_TERMINAL_FADE_OUT_MS;
}

function spawnHorde(state: GameState): number {
  const span = CHALLENGE_HORDE_COUNT_MAX - CHALLENGE_HORDE_COUNT_MIN;
  const count = CHALLENGE_HORDE_COUNT_MIN + Math.floor(state.rng.next() * (span + 1));
  let spawned = 0;
  for (let i = 0; i < count; i += 1) {
    const position = pickAroundPlayer(
      state,
      CHALLENGE_HORDE_SPAWN_MIN_DIST,
      CHALLENGE_HORDE_SPAWN_MAX_DIST,
      (x, y) => isSafeEnemySpawn(state, x, y, 12),
    );
    const x = position?.x ?? state.player.x + CHALLENGE_HORDE_SPAWN_MIN_DIST;
    const y = position?.y ?? state.player.y;
    const enemy = spawnEnemy(state, SCRAP_DRONE_ENEMY_ID, x, y, false);
    enemy.challengeMarked = true;
    spawned += 1;
  }
  return spawned;
}

function spawnGoldenMob(state: GameState): EnemyState | null {
  const position = pickAroundPlayer(
    state,
    CHALLENGE_GOLDEN_SPAWN_MIN_DIST,
    CHALLENGE_GOLDEN_SPAWN_MAX_DIST,
    (x, y) => isSafeEnemySpawn(state, x, y, 14),
  );
  const x = position?.x ?? state.player.x + CHALLENGE_GOLDEN_SPAWN_MIN_DIST;
  const y = position?.y ?? state.player.y;
  return spawnEnemy(state, GOLDEN_MOB_ENEMY_ID, x, y, false);
}

function ephemeralChestPlacementValid(state: GameState, x: number, y: number): boolean {
  const inset = 88 + CHALLENGE_CHEST_RADIUS;
  const maxX = Math.max(0, ARENA.halfWidth - inset);
  const maxY = Math.max(0, ARENA.halfHeight - inset);
  if (x < -maxX || x > maxX || y < -maxY || y > maxY) {
    return false;
  }
  if (!isClearOfObstacles(state, x, y, CHALLENGE_CHEST_RADIUS)) {
    return false;
  }
  const clearSq = MAP_STRUCTURE_CLEARANCE * MAP_STRUCTURE_CLEARANCE;
  for (const chest of state.chests) {
    const dx = x - chest.x;
    const dy = y - chest.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  for (const tower of state.radioTowers) {
    if (tower.fadeOutMs > 0) {
      continue;
    }
    const dx = x - tower.x;
    const dy = y - tower.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  for (const terminal of state.challengeTerminals) {
    const dx = x - terminal.x;
    const dy = y - terminal.y;
    if (dx * dx + dy * dy < clearSq) {
      return false;
    }
  }
  const dist = Math.hypot(x - state.player.x, y - state.player.y);
  return dist >= CHALLENGE_CHEST_SPAWN_MIN_DIST && dist <= CHALLENGE_CHEST_SPAWN_MAX_DIST;
}

function spawnEphemeralChest(state: GameState): EphemeralChest | null {
  const position = pickAroundPlayer(
    state,
    CHALLENGE_CHEST_SPAWN_MIN_DIST,
    CHALLENGE_CHEST_SPAWN_MAX_DIST,
    (x, y) => ephemeralChestPlacementValid(state, x, y),
  );
  if (!position) {
    return null;
  }
  const chest: EphemeralChest = {
    id: nextEntityId(state),
    x: position.x,
    y: position.y,
    radius: CHALLENGE_CHEST_RADIUS,
    remainingMs: CHALLENGE_CHEST_DURATION_MS,
    fadeOutMs: 0,
  };
  state.ephemeralChest = chest;
  return chest;
}

export function pickChallengeId(state: GameState): ChallengeId {
  const forced = state.forcedChallengeId;
  if (forced) {
    return forced;
  }
  const pool = CHALLENGE_IDS.filter((id) => id !== state.lastChallengeId);
  if (pool.length === 0) {
    return CHALLENGE_IDS[0] ?? "markedHorde";
  }
  return state.rng.pick(pool);
}

function startChallenge(state: GameState, id: ChallengeId): void {
  const def = challengeDef(id);
  const challenge: ActiveChallenge = {
    id,
    remainingMs: def.durationMs,
    durationMs: def.durationMs,
    lastHp: state.player.hp,
    markedTotal: 0,
    goldenEnemyId: 0,
  };
  state.activeChallenge = challenge;
  state.lastChallengeId = id;
  state.forcedChallengeId = null;

  if (id === "markedHorde") {
    challenge.markedTotal = spawnHorde(state);
    if (challenge.markedTotal <= 0) {
      failChallenge(state);
    }
    return;
  }
  if (id === "goldenMob") {
    const golden = spawnGoldenMob(state);
    if (!golden) {
      failChallenge(state);
      return;
    }
    challenge.goldenEnemyId = golden.id;
    return;
  }
  if (id === "ephemeralChest") {
    if (!spawnEphemeralChest(state)) {
      failChallenge(state);
    }
  }
}

function succeedChallenge(state: GameState): void {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return;
  }
  unmarkChallengeEnemies(state);
  fadeEphemeralChest(state);
  grantChallengeScraps(state);
  const objectId = pickChallengeRewardId(state);
  if (objectId) {
    grantRunObject(state, objectId, CHALLENGE_TERMINAL_TOAST_LIFE_MS);
  }
  spawnChestOpenFx(state, state.player.x, state.player.y, 0xc5_6b_ff, 320);
  queueSfx(state, "challengeSuccess");
  showChallengeBanner(state, "success");
  state.activeChallenge = null;
}

function failChallenge(state: GameState): void {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return;
  }
  if (challenge.id === "goldenMob" && challenge.goldenEnemyId > 0) {
    despawnGoldenMob(state, challenge.goldenEnemyId);
  }
  unmarkChallengeEnemies(state);
  fadeEphemeralChest(state);
  queueSfx(state, "challengeFail");
  showChallengeBanner(state, "fail");
  state.activeChallenge = null;
}

function activateTerminal(state: GameState, terminal: ChallengeTerminal): void {
  if (!isTerminalUnused(terminal) || state.activeChallenge) {
    return;
  }
  terminal.activated = true;
  terminal.fadeOutMs = CHALLENGE_TERMINAL_FADE_OUT_MS;
  const id = pickChallengeId(state);
  startChallenge(state, id);
}

function findNearestTerminalInRange(state: GameState): ChallengeTerminal | null {
  if (state.activeChallenge) {
    return null;
  }
  let nearest: ChallengeTerminal | null = null;
  let nearestD2 = Number.POSITIVE_INFINITY;
  for (const terminal of state.challengeTerminals) {
    if (!isTerminalUnused(terminal) || !isPlayerInChallengeTerminalRange(state, terminal)) {
      continue;
    }
    const d2 = distSq(state.player.x, state.player.y, terminal.x, terminal.y);
    if (d2 < nearestD2) {
      nearest = terminal;
      nearestD2 = d2;
    }
  }
  return nearest;
}

export function tryInteractChallenge(state: GameState, interact: boolean): boolean {
  if (!interact || state.status !== "playing") {
    return false;
  }
  const terminal = findNearestTerminalInRange(state);
  const chest = state.ephemeralChest;
  const chestInRange = chest && isPlayerInEphemeralChestRange(state, chest) ? chest : null;
  if (state.activeChallenge?.id === "ephemeralChest" && chestInRange) {
    succeedChallenge(state);
    return true;
  }
  const scrap = findNearestChestInRange(state);

  let bestKind: "terminal" | "ephemeral" | "scrap" | null = null;
  let bestD2 = Number.POSITIVE_INFINITY;
  if (terminal) {
    bestKind = "terminal";
    bestD2 = distSq(state.player.x, state.player.y, terminal.x, terminal.y);
  }
  if (chestInRange) {
    const d2 = distSq(state.player.x, state.player.y, chestInRange.x, chestInRange.y);
    if (d2 < bestD2) {
      bestKind = "ephemeral";
      bestD2 = d2;
    }
  }
  if (scrap) {
    const d2 = distSq(state.player.x, state.player.y, scrap.x, scrap.y);
    if (d2 < bestD2) {
      bestKind = "scrap";
    }
  }

  if (bestKind === "terminal" && terminal) {
    activateTerminal(state, terminal);
    return true;
  }
  if (bestKind === "ephemeral" && chestInRange && state.activeChallenge?.id === "ephemeralChest") {
    succeedChallenge(state);
    return true;
  }
  return false;
}

export function activateNearestChallengeTerminal(state: GameState): boolean {
  if (state.status !== "playing" && state.status !== "paused") {
    return false;
  }
  if (state.activeChallenge) {
    return false;
  }
  let chosen: ChallengeTerminal | null = null;
  let chosenD2 = Number.POSITIVE_INFINITY;
  for (const terminal of state.challengeTerminals) {
    if (!isTerminalUnused(terminal)) {
      continue;
    }
    if (isPlayerInChallengeTerminalRange(state, terminal)) {
      chosen = terminal;
      break;
    }
    const d2 = distSq(state.player.x, state.player.y, terminal.x, terminal.y);
    if (d2 < chosenD2) {
      chosen = terminal;
      chosenD2 = d2;
    }
  }
  if (!chosen) {
    return false;
  }
  activateTerminal(state, chosen);
  return true;
}

function tickActiveChallenge(state: GameState, dt: number): void {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return;
  }
  if (state.status !== "playing") {
    return;
  }
  if (state.player.hp <= 0) {
    failChallenge(state);
    return;
  }

  const dtMs = dt * 1000;
  challenge.remainingMs = Math.max(0, challenge.remainingMs - dtMs);

  if (challenge.id === "noDamage") {
    if (state.playerStruckThisTick || state.playerHpLostThisTick > 0) {
      failChallenge(state);
      return;
    }
    challenge.lastHp = state.player.hp;
  }

  if (challenge.id === "noDash" && state.player.dashing) {
    failChallenge(state);
    return;
  }

  if (challenge.id === "markedHorde") {
    const living = livingMarkedCount(state);
    if (challenge.markedTotal > 0 && living <= 0) {
      succeedChallenge(state);
      return;
    }
  }

  if (challenge.id === "goldenMob") {
    if (!findEnemyById(state, challenge.goldenEnemyId)) {
      succeedChallenge(state);
      return;
    }
  }

  if (challenge.id === "ephemeralChest") {
    const chest = state.ephemeralChest;
    if (chest && chest.fadeOutMs <= 0) {
      chest.remainingMs = challenge.remainingMs;
    }
  }

  if (challenge.remainingMs <= 0) {
    if (challenge.id === "noDamage" || challenge.id === "noDash") {
      succeedChallenge(state);
      return;
    }
    failChallenge(state);
  }
}

function maybeSpawnScheduledChallengeTerminal(state: GameState): void {
  if (!state.autoSpawn) {
    return;
  }
  if (state.timeMs + 0.5 < state.nextChallengeTerminalMs) {
    return;
  }
  if (challengeTerminalOverlapsBossWindow(state.timeMs)) {
    const resume = nextChallengeTerminalBossWindowResumeMs(state.timeMs);
    if (resume !== null) {
      state.nextChallengeTerminalMs = resume;
    }
    return;
  }
  if (countUnusedChallengeTerminals(state) >= CHALLENGE_TERMINAL_MAX_UNUSED) {
    state.nextChallengeTerminalMs = state.timeMs + CHALLENGE_TERMINAL_INTERVAL_MS;
    return;
  }
  const spawned = spawnChallengeTerminal(state);
  if (spawned) {
    state.nextChallengeTerminalMs = state.timeMs + CHALLENGE_TERMINAL_INTERVAL_MS;
    return;
  }
  state.nextChallengeTerminalMs = state.timeMs + 1000;
}

function tickTerminals(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  for (const terminal of state.challengeTerminals) {
    terminal.ageMs += dtMs;
    if (terminal.fadeOutMs > 0) {
      terminal.fadeOutMs = Math.max(0, terminal.fadeOutMs - dtMs);
    }
  }
}

function removeFadedTerminals(state: GameState): void {
  for (let i = state.challengeTerminals.length - 1; i >= 0; i -= 1) {
    const terminal = state.challengeTerminals[i];
    if (terminal && terminal.activated && terminal.fadeOutMs <= 0) {
      state.challengeTerminals.splice(i, 1);
    }
  }
}

function tickEphemeralChestFade(state: GameState, dt: number): void {
  const chest = state.ephemeralChest;
  if (!chest) {
    return;
  }
  if (chest.fadeOutMs > 0) {
    chest.fadeOutMs = Math.max(0, chest.fadeOutMs - dt * 1000);
    if (chest.fadeOutMs <= 0) {
      state.ephemeralChest = null;
    }
  }
}

export function tickChallengeTerminals(state: GameState, dt: number): void {
  if (state.challengeBannerMs > 0) {
    state.challengeBannerMs = Math.max(0, state.challengeBannerMs - dt * 1000);
    if (state.challengeBannerMs <= 0) {
      state.challengeBanner = null;
    }
  }
  maybeSpawnScheduledChallengeTerminal(state);
  tickTerminals(state, dt);
  removeFadedTerminals(state);
  tickEphemeralChestFade(state, dt);
}

export function tickActiveChallengeAfterCombat(state: GameState, dt: number): void {
  tickActiveChallenge(state, dt);
}

export function challengeHudProgress(state: GameState): {
  name: string;
  goal: string;
  remainingMs: number;
  durationMs: number;
  detail: string;
} | null {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return null;
  }
  const def = challengeDef(challenge.id);
  let detail = def.goal;
  if (challenge.id === "markedHorde") {
    const living = livingMarkedCount(state);
    const killed = Math.max(0, challenge.markedTotal - living);
    detail = `${def.goal} · ${killed}/${challenge.markedTotal}`;
  }
  return {
    name: def.name,
    goal: detail,
    remainingMs: challenge.remainingMs,
    durationMs: challenge.durationMs,
    detail,
  };
}
