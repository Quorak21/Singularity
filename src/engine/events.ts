import {
  ARENA,
  DYNAMIC_EVENT_CADENCE_MS,
  DYNAMIC_EVENT_IDS,
  DYNAMIC_EVENT_INTERVAL_MS,
  ENEMIES,
  LIGHTNING_BLAST_MS,
  LIGHTNING_MAX_STRIKES,
  LIGHTNING_PLACE_ATTEMPTS,
  LIGHTNING_STRIKE_INTERVAL_MAX_MS,
  LIGHTNING_STRIKE_INTERVAL_MIN_MS,
  LIGHTNING_STRIKE_RADIUS,
  LIGHTNING_TELEGRAPH_MS,
  dynamicEventDef,
  lightningEnemyDamage,
  lightningPlayerDamage,
  nextBossWindowResumeMs,
} from "../data";
import type { DynamicEventId } from "../data/events";
import { clampPointToArena } from "./arenaClamp";
import { circlesOverlap } from "./collision";
import { noteEnemyHit, notePlayerHit } from "./fx";
import { queueSfx } from "./sfx";
import { clearGravityWells, spawnGravityWells } from "./gravity";
import { nextEntityId } from "./ids";
import { playerIgnoresDamage } from "./jammer";
import { incomingPlayerDamage } from "./mastery";
import { circleHitsAnyObstacle, hasClearObstaclePath } from "./obstacles";
import { enemyDamageTaken } from "./support";
import type { DynamicEventRuntime, GameState, LightningStrike } from "./types";

export function createDynamicEventRuntime(id: DynamicEventId): DynamicEventRuntime {
  const def = dynamicEventDef(id);
  return {
    id,
    remainingMs: def.durationMs,
    durationMs: def.durationMs,
  };
}

export function isEnergyOutageActive(state: GameState): boolean {
  return state.activeEvent?.id === "energyOutage";
}

function pickScheduledEventId(state: GameState): DynamicEventId {
  const lastId = state.lastEventId;
  const pool =
    lastId === null
      ? DYNAMIC_EVENT_IDS
      : DYNAMIC_EVENT_IDS.filter((id) => id !== lastId);
  return state.rng.pick(pool.length > 0 ? pool : DYNAMIC_EVENT_IDS);
}

function nextStrikeIntervalMs(state: GameState): number {
  return state.rng.range(LIGHTNING_STRIKE_INTERVAL_MIN_MS, LIGHTNING_STRIKE_INTERVAL_MAX_MS);
}

function strikeFitsArena(x: number, y: number, radius: number): boolean {
  const clamped = clampPointToArena(x, y, radius);
  return clamped.x === x && clamped.y === y;
}

export function lightningStrikePlacementValid(
  state: GameState,
  x: number,
  y: number,
  radius = LIGHTNING_STRIKE_RADIUS,
): boolean {
  return strikeFitsArena(x, y, radius) && !circleHitsAnyObstacle(state.obstacles, x, y, radius);
}

function placeLightningStrike(state: GameState): { x: number; y: number } | null {
  const radius = LIGHTNING_STRIKE_RADIUS;
  const maxX = Math.max(0, ARENA.halfWidth - radius);
  const maxY = Math.max(0, ARENA.halfHeight - radius);
  for (let attempt = 0; attempt < LIGHTNING_PLACE_ATTEMPTS; attempt += 1) {
    const x = state.rng.range(-maxX, maxX);
    const y = state.rng.range(-maxY, maxY);
    if (lightningStrikePlacementValid(state, x, y, radius)) {
      return { x, y };
    }
  }
  return null;
}

function spawnLightningStrike(state: GameState): LightningStrike | null {
  if (state.lightningStrikes.length >= LIGHTNING_MAX_STRIKES) {
    return null;
  }
  const placed = placeLightningStrike(state);
  if (!placed) {
    return null;
  }
  const strike: LightningStrike = {
    id: nextEntityId(state),
    x: placed.x,
    y: placed.y,
    radius: LIGHTNING_STRIKE_RADIUS,
    phase: "telegraph",
    remainingMs: LIGHTNING_TELEGRAPH_MS,
    telegraphMaxMs: LIGHTNING_TELEGRAPH_MS,
    playerDamage: lightningPlayerDamage(state.tier),
  };
  state.lightningStrikes.push(strike);
  return strike;
}

function applyLightningPlayerHit(state: GameState, damage: number): void {
  if (playerIgnoresDamage(state)) {
    return;
  }
  const before = state.player.hp;
  state.player.hp = Math.max(0, before - incomingPlayerDamage(state, damage));
  notePlayerHit(state, before - state.player.hp);
  if (state.player.hp <= 0) {
    state.status = "gameover";
  }
}

function detonateLightningStrike(state: GameState, strike: LightningStrike): void {
  queueSfx(state, "lightningStrike");
  if (
    circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius,
      strike.x,
      strike.y,
      strike.radius,
    ) &&
    hasClearObstaclePath(state.obstacles, strike.x, strike.y, state.player.x, state.player.y)
  ) {
    applyLightningPlayerHit(state, strike.playerDamage);
  }

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      continue;
    }
    if (
      !circlesOverlap(enemy.x, enemy.y, enemy.radius, strike.x, strike.y, strike.radius) ||
      !hasClearObstaclePath(state.obstacles, strike.x, strike.y, enemy.x, enemy.y)
    ) {
      continue;
    }
    const dealt = enemyDamageTaken(
      state,
      enemy,
      lightningEnemyDamage(enemy.maxHp, enemy.defId),
    );
    enemy.hp -= dealt;
    noteEnemyHit(state, enemy, dealt);
  }
}

export function updateLightningStrikes(state: GameState, dt: number): boolean {
  const dtMs = dt * 1000;
  const remaining: Array<LightningStrike> = [];
  let killed = false;
  for (const strike of state.lightningStrikes) {
    strike.remainingMs -= dtMs;
    if (strike.phase === "telegraph" && strike.remainingMs <= 0) {
      detonateLightningStrike(state, strike);
      strike.phase = "blast";
      strike.remainingMs = LIGHTNING_BLAST_MS;
      remaining.push(strike);
      continue;
    }
    if (strike.remainingMs > 0) {
      remaining.push(strike);
    }
  }
  state.lightningStrikes = remaining;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      killed = true;
      break;
    }
  }
  return killed;
}

function cancelEnergyOutageTelegraphs(state: GameState): void {
  for (const enemy of state.enemies) {
    const def = ENEMIES[enemy.defId];
    if (!def?.ranged && !def?.laser) {
      continue;
    }
    enemy.telegraphMs = 0;
    enemy.aimLocked = false;
  }
}

function beginDynamicEvent(state: GameState, id: DynamicEventId): void {
  state.activeEvent = createDynamicEventRuntime(id);
  state.lastEventId = id;
  if (id === "lightningStorm") {
    state.nextLightningStrikeMs = 0;
    spawnLightningStrike(state);
    state.nextLightningStrikeMs = nextStrikeIntervalMs(state);
  }
  if (id === "energyOutage") {
    cancelEnergyOutageTelegraphs(state);
  }
  if (id === "gravityShift") {
    spawnGravityWells(state);
  }
  if (id === "lightningStorm") {
    queueSfx(state, "eventLightning");
  } else if (id === "energyOutage") {
    queueSfx(state, "eventOutage");
  } else if (id === "gravityShift") {
    queueSfx(state, "eventGravity");
  }
}

function endDynamicEvent(state: GameState): void {
  state.activeEvent = null;
  state.nextLightningStrikeMs = 0;
  clearGravityWells(state);
}

function deferNextEvent(state: GameState, durationMs: number): void {
  state.nextEventMs = Math.max(
    state.nextEventMs,
    state.timeMs + durationMs + DYNAMIC_EVENT_INTERVAL_MS,
  );
}

export function startDynamicEvent(state: GameState, id: DynamicEventId): boolean {
  if (state.status !== "playing") {
    return false;
  }
  if (state.activeEvent && state.activeEvent.id !== id) {
    return false;
  }
  const def = dynamicEventDef(id);
  if (state.activeEvent && state.activeEvent.id === id) {
    state.activeEvent.remainingMs = def.durationMs;
    state.activeEvent.durationMs = def.durationMs;
    if (id === "energyOutage") {
      cancelEnergyOutageTelegraphs(state);
    }
    if (id === "gravityShift") {
      spawnGravityWells(state);
    }
    deferNextEvent(state, def.durationMs);
    return true;
  }
  beginDynamicEvent(state, id);
  deferNextEvent(state, def.durationMs);
  return true;
}

function maybeStartScheduledEvent(state: GameState): void {
  if (state.activeEvent) {
    return;
  }
  if (state.timeMs < state.nextEventMs) {
    return;
  }
  const id = pickScheduledEventId(state);
  const def = dynamicEventDef(id);
  const resumeMs = nextBossWindowResumeMs(state.timeMs, def.durationMs);
  if (resumeMs !== null) {
    state.nextEventMs = resumeMs + 1;
    return;
  }
  beginDynamicEvent(state, id);
  state.nextEventMs = state.timeMs + DYNAMIC_EVENT_CADENCE_MS;
}

function tickLightningStorm(state: GameState, dtMs: number): void {
  if (!state.activeEvent || state.activeEvent.id !== "lightningStorm") {
    return;
  }
  state.nextLightningStrikeMs -= dtMs;
  while (
    state.nextLightningStrikeMs <= 0 &&
    state.lightningStrikes.length < LIGHTNING_MAX_STRIKES
  ) {
    spawnLightningStrike(state);
    state.nextLightningStrikeMs += nextStrikeIntervalMs(state);
  }
}

export function tickDynamicEventClock(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  if (state.activeEvent) {
    state.activeEvent.remainingMs = Math.max(0, state.activeEvent.remainingMs - dtMs);
    if (state.activeEvent.remainingMs <= 0) {
      endDynamicEvent(state);
    }
  }
  maybeStartScheduledEvent(state);
}

export function tickLightningStormPhase(state: GameState, dt: number): boolean {
  tickLightningStorm(state, dt * 1000);
  return updateLightningStrikes(state, dt);
}

