import {
  DEMON_ENEMY_ID,
  DEMON_SPEED_RATIO,
  ENEMIES,
  GOLDEN_MOB_ENEMY_ID,
  RELAY_ENEMY_ID,
  isBossEnemyId,
  temporalSpeedMultiplier,
} from "../data";
import { goldenFleeSpeed } from "./flee";
import type { EnemySupportDef } from "../data/types";
import { distSq } from "./math";
import type { EnemyState, GameState } from "./types";

export function relaySupportDef(): EnemySupportDef | undefined {
  return ENEMIES[RELAY_ENEMY_ID]?.support;
}

export function isRelayEnemy(enemy: EnemyState): boolean {
  return enemy.defId === RELAY_ENEMY_ID;
}

export function isStationaryEnemy(enemy: EnemyState): boolean {
  return isRelayEnemy(enemy);
}

function buffedByRelays(
  enemy: EnemyState,
  relays: ReadonlyArray<EnemyState>,
  auraRadius: number,
): boolean {
  if (enemy.hp <= 0 || isRelayEnemy(enemy) || relays.length === 0) {
    return false;
  }

  const radiusSq = auraRadius * auraRadius;
  for (const relay of relays) {
    if (relay.hp > 0 && distSq(enemy.x, enemy.y, relay.x, relay.y) <= radiusSq) {
      return true;
    }
  }
  return false;
}

export function isSupportBuffed(state: GameState, enemy: EnemyState): boolean {
  const support = relaySupportDef();
  if (!support || enemy.hp <= 0 || isRelayEnemy(enemy)) {
    return false;
  }

  const radiusSq = support.auraRadius * support.auraRadius;
  for (const other of state.enemies) {
    if (other.hp > 0 && isRelayEnemy(other) && distSq(enemy.x, enemy.y, other.x, other.y) <= radiusSq) {
      return true;
    }
  }
  return false;
}

export function refreshSupportAuras(state: GameState): void {
  const support = relaySupportDef();
  const relays: Array<EnemyState> = [];
  if (support) {
    for (const enemy of state.enemies) {
      if (enemy.hp > 0 && isRelayEnemy(enemy)) {
        relays.push(enemy);
      }
    }
  }

  const auraRadius = support?.auraRadius ?? 0;
  for (const enemy of state.enemies) {
    enemy.supportBuffed = support ? buffedByRelays(enemy, relays, auraRadius) : false;
  }
}

export function enemyDamageTaken(state: GameState, enemy: EnemyState, rawDamage: number): number {
  if (enemy.defId === DEMON_ENEMY_ID) {
    return 0;
  }
  const support = relaySupportDef();
  if (!support || enemy.hp <= 0 || isRelayEnemy(enemy)) {
    return rawDamage;
  }
  if (!enemy.supportBuffed && !isSupportBuffed(state, enemy)) {
    return rawDamage;
  }
  return rawDamage * support.damageTakenFactor;
}

export function enemyMoveSpeed(state: GameState, enemy: EnemyState): number {
  if (enemy.defId === GOLDEN_MOB_ENEMY_ID) {
    return goldenFleeSpeed(state);
  }
  if (enemy.defId === DEMON_ENEMY_ID) {
    return state.player.moveSpeed * DEMON_SPEED_RATIO;
  }
  const timed = isBossEnemyId(enemy.defId)
    ? enemy.moveSpeed
    : enemy.moveSpeed * temporalSpeedMultiplier(state.timeMs);
  const support = relaySupportDef();
  if (!support || enemy.hp <= 0 || isRelayEnemy(enemy)) {
    return timed;
  }
  if (!enemy.supportBuffed && !isSupportBuffed(state, enemy)) {
    return timed;
  }
  return timed * support.moveSpeedFactor;
}
