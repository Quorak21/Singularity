import { ENEMIES, HIT_FLASH_MS, JAMMER_ENEMY_ID } from "../data";
import type { EnemyZoneDef } from "../data/types";
import { distSq } from "./math";
import type { GameState, JammerZone } from "./types";

export function jammerZoneDef(): EnemyZoneDef | undefined {
  return ENEMIES[JAMMER_ENEMY_ID]?.zone;
}

function nextId(state: GameState): number {
  const id = state.nextId;
  state.nextId += 1;
  return id;
}

export function playerInActiveJammerZone(state: GameState): boolean {
  const player = state.player;
  for (const zone of state.jammerZones) {
    if (zone.phase !== "active") {
      continue;
    }
    if (distSq(player.x, player.y, zone.x, zone.y) <= zone.radius * zone.radius) {
      return true;
    }
  }
  return false;
}

export function playerJammerSlowFactor(state: GameState): number {
  let factor = 1;
  const player = state.player;
  for (const zone of state.jammerZones) {
    if (zone.phase !== "active") {
      continue;
    }
    if (distSq(player.x, player.y, zone.x, zone.y) <= zone.radius * zone.radius) {
      factor = Math.min(factor, zone.slowFactor);
    }
  }
  return factor;
}

export function dropJammerZone(
  state: GameState,
  x: number,
  y: number,
  zoneDef: EnemyZoneDef,
): JammerZone {
  const zone: JammerZone = {
    id: nextId(state),
    x,
    y,
    radius: zoneDef.radius,
    phase: "telegraph",
    remainingMs: zoneDef.telegraphMs,
    telegraphMaxMs: zoneDef.telegraphMs,
    durationMs: zoneDef.durationMs,
    tickDamage: zoneDef.tickDamage,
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

function zoneIgnoresDamage(state: GameState): boolean {
  return state.invincible || state.player.dashing;
}

export function applyJammerZoneDamage(state: GameState, dt: number): boolean {
  if (!playerInActiveJammerZone(state)) {
    state.jammerTickMs = 0;
    return false;
  }

  const zoneDef = jammerZoneDef();
  const interval = Math.max(1, zoneDef?.tickIntervalMs ?? 500);
  const damage = zoneDef?.tickDamage ?? 8;
  state.jammerTickMs += dt * 1000;

  let hit = false;
  while (state.jammerTickMs >= interval) {
    state.jammerTickMs -= interval;
    if (zoneIgnoresDamage(state)) {
      continue;
    }
    state.player.hp = Math.max(0, state.player.hp - damage);
    state.player.hitFlashMs = HIT_FLASH_MS + 40;
    hit = true;
    if (state.player.hp <= 0) {
      state.status = "gameover";
      break;
    }
  }
  return hit;
}
