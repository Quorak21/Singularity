import { ENEMIES, JAMMER_ENEMY_ID, MAX_JAMMER_ZONES } from "../data";
import type { EnemyZoneDef } from "../data/types";
import { notePlayerHit } from "./fx";
import { nextEntityId } from "./ids";
import { incomingPlayerDamage } from "./mastery";
import { distSq } from "./math";
import type { GameState, JammerZone } from "./types";

export function jammerZoneDef(): EnemyZoneDef | undefined {
  return ENEMIES[JAMMER_ENEMY_ID]?.zone;
}

function playerOverlapsZone(state: GameState, zone: GameState["jammerZones"][number]): boolean {
  const player = state.player;
  const reach = zone.radius + player.radius;
  return distSq(player.x, player.y, zone.x, zone.y) <= reach * reach;
}

export function playerJammerSlowFactor(state: GameState): number {
  let factor = 1;
  for (const zone of state.jammerZones) {
    if (zone.phase !== "active") {
      continue;
    }
    if (playerOverlapsZone(state, zone)) {
      factor = Math.min(factor, zone.slowFactor);
    }
  }
  return factor;
}

function overlappingActiveZone(state: GameState): GameState["jammerZones"][number] | undefined {
  for (const zone of state.jammerZones) {
    if (zone.phase === "active" && playerOverlapsZone(state, zone)) {
      return zone;
    }
  }
  return undefined;
}

export function dropJammerZone(
  state: GameState,
  x: number,
  y: number,
  zoneDef: EnemyZoneDef,
  damageScale = 1,
): JammerZone {
  if (state.jammerZones.length >= MAX_JAMMER_ZONES) {
    state.jammerZones.shift();
  }
  const zone: JammerZone = {
    id: nextEntityId(state),
    x,
    y,
    radius: zoneDef.radius,
    phase: "telegraph",
    remainingMs: zoneDef.telegraphMs,
    telegraphMaxMs: zoneDef.telegraphMs,
    durationMs: zoneDef.durationMs,
    tickDamage: zoneDef.tickDamage * Math.max(0, damageScale),
    tickIntervalMs: zoneDef.tickIntervalMs,
    slowFactor: zoneDef.slowFactor,
    color: zoneDef.color,
  };
  state.jammerZones.push(zone);
  return zone;
}

export function updateJammerZones(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  const remaining: Array<JammerZone> = [];
  for (const zone of state.jammerZones) {
    zone.remainingMs -= dtMs;
    if (zone.phase === "telegraph" && zone.remainingMs <= 0) {
      zone.phase = "active";
      zone.remainingMs = zone.durationMs;
      remaining.push(zone);
      continue;
    }
    if (zone.remainingMs > 0) {
      remaining.push(zone);
    }
  }
  state.jammerZones = remaining;
}

export function playerIgnoresDamage(state: GameState): boolean {
  return state.invincible || state.player.dashing || state.status !== "playing";
}

export function applyJammerZoneDamage(state: GameState, dt: number): boolean {
  const zone = overlappingActiveZone(state);
  if (!zone) {
    return false;
  }

  const zoneDef = jammerZoneDef();
  const interval = Math.max(1, zone.tickIntervalMs ?? zoneDef?.tickIntervalMs ?? 500);
  const damage = zone.tickDamage ?? zoneDef?.tickDamage ?? 8;
  state.jammerTickMs += dt * 1000;

  let hit = false;
  while (state.jammerTickMs >= interval) {
    if (playerIgnoresDamage(state)) {
      state.jammerTickMs = interval;
      break;
    }
    state.jammerTickMs -= interval;
    const before = state.player.hp;
    state.player.hp = Math.max(0, before - incomingPlayerDamage(state, damage));
    notePlayerHit(state, before - state.player.hp);
    hit = true;
    if (state.player.hp <= 0) {
      state.status = "gameover";
      break;
    }
  }
  return hit;
}
