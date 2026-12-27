import {
  DYNAMIC_EVENT_FIRST_MS,
  DYNAMIC_EVENT_IDS,
  DYNAMIC_EVENT_INTERVAL_MS,
  LIGHTNING_BLAST_MS,
  LIGHTNING_MAX_STRIKES,
  LIGHTNING_PLACE_ATTEMPTS,
  LIGHTNING_SPAWN_RADIUS_MAX,
  LIGHTNING_SPAWN_RADIUS_MIN,
  LIGHTNING_STRIKE_INTERVAL_MAX_MS,
  LIGHTNING_STRIKE_INTERVAL_MIN_MS,
  LIGHTNING_STRIKE_RADIUS,
  LIGHTNING_TELEGRAPH_MS,
  dynamicEventDef,
  lightningEnemyDamage,
  lightningPlayerDamage,
} from "../data";
import type { DynamicEventId } from "../data/events";
import { clampPointToArena } from "./arenaClamp";
import { circlesOverlap } from "./collision";
import { noteEnemyHit, notePlayerHit } from "./fx";
import { nextEntityId } from "./ids";
import { playerIgnoresDamage } from "./jammer";
import { incomingPlayerDamage } from "./mastery";
import { circleHitsAnyObstacle } from "./obstacles";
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

export function activeDynamicEvent(state: GameState): DynamicEventRuntime | null {
  return state.activeEvent;
}

function pickScheduledEventId(state: GameState): DynamicEventId {
  return state.rng.pick(DYNAMIC_EVENT_IDS);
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
  for (let attempt = 0; attempt < LIGHTNING_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(LIGHTNING_SPAWN_RADIUS_MIN, LIGHTNING_SPAWN_RADIUS_MAX);
    const rawX = state.player.x + Math.cos(angle) * dist;
    const rawY = state.player.y + Math.sin(angle) * dist;
    const clamped = clampPointToArena(rawX, rawY, radius);
    if (lightningStrikePlacementValid(state, clamped.x, clamped.y, radius)) {
      return clamped;
    }
  }

  const fallback = clampPointToArena(state.player.x, state.player.y, radius);
  if (lightningStrikePlacementValid(state, fallback.x, fallback.y, radius)) {
    return fallback;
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
  state.player.hp = Math.max(0, state.player.hp - incomingPlayerDamage(state, damage));
  notePlayerHit(state);
  if (state.player.hp <= 0) {
    state.status = "gameover";
  }
}

function detonateLightningStrike(state: GameState, strike: LightningStrike): void {
  if (
    circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius,
      strike.x,
      strike.y,
      strike.radius,
    )
  ) {
    applyLightningPlayerHit(state, strike.playerDamage);
  }

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      continue;
    }
    if (
      !circlesOverlap(enemy.x, enemy.y, enemy.radius, strike.x, strike.y, strike.radius)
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

function beginDynamicEvent(state: GameState, id: DynamicEventId): void {
  state.activeEvent = createDynamicEventRuntime(id);
  if (id === "lightningStorm") {
    state.nextLightningStrikeMs = 0;
    spawnLightningStrike(state);
    state.nextLightningStrikeMs = nextStrikeIntervalMs(state);
  }
}

function endDynamicEvent(state: GameState): void {
  state.activeEvent = null;
  state.nextLightningStrikeMs = 0;
}

export function startDynamicEvent(state: GameState, id: DynamicEventId): boolean {
  if (state.status !== "playing") {
    return false;
  }
  if (state.activeEvent && state.activeEvent.id !== id) {
    return false;
  }
  if (state.activeEvent && state.activeEvent.id === id) {
    const def = dynamicEventDef(id);
    state.activeEvent.remainingMs = def.durationMs;
    state.activeEvent.durationMs = def.durationMs;
    return true;
  }
  beginDynamicEvent(state, id);
  if (state.timeMs >= state.nextEventMs) {
    state.nextEventMs = state.timeMs + DYNAMIC_EVENT_INTERVAL_MS;
  }
  return true;
}

function maybeStartScheduledEvent(state: GameState): void {
  if (state.activeEvent) {
    return;
  }
  if (state.timeMs < state.nextEventMs) {
    return;
  }
  beginDynamicEvent(state, pickScheduledEventId(state));
  state.nextEventMs = state.timeMs + DYNAMIC_EVENT_INTERVAL_MS;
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

export function tickDynamicEvents(state: GameState, dt: number): boolean {
  const dtMs = dt * 1000;
  if (state.activeEvent) {
    state.activeEvent.remainingMs = Math.max(0, state.activeEvent.remainingMs - dtMs);
    if (state.activeEvent.remainingMs <= 0) {
      endDynamicEvent(state);
    }
  }
  maybeStartScheduledEvent(state);
  tickLightningStorm(state, dtMs);
  return updateLightningStrikes(state, dt);
}

export function initialNextEventMs(): number {
  return DYNAMIC_EVENT_FIRST_MS;
}
