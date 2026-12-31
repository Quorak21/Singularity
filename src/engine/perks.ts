import {
  MAX_GROUND_PERKS,
  PERK_CADENCE_BONUS,
  PERK_DEV_SPAWN_DIST,
  PERK_DROP_ANGLE,
  PERK_DROP_COOLDOWN_MS,
  PERK_DROP_SPREAD_PX,
  PERK_FADE_MS,
  PERK_IDS,
  PERK_LIFE_MS,
  PERK_LOOT_CLEARANCE_PX,
  PERK_PICKUP_PAD,
  PERK_SPEED_BONUS,
  PERK_TOAST_LIFE_MS,
  formatPerkPickupToast,
  isBigBossId,
  isMiniBossId,
  perkDef,
  perkDropChance,
  perkDropRadius,
  perkIdFromRoll,
  perkShieldHp,
} from "../data";
import type { PerkId } from "../data/perks";
import { clampPointToArena } from "./arenaClamp";
import { circlesOverlap } from "./collision";
import { spawnRunToast } from "./fx";
import { nextEntityId } from "./ids";
import { incomingPlayerDamage } from "./mastery";
import { distSq } from "./math";
import { startJackpotRoll } from "./jackpot";
import { pickupJoker } from "./joker";
import { isClearOfObstacles, placeClearOfObstacles } from "./obstacles";
import type { ActivePerk, EnemyState, GameState, PerkDrop } from "./types";

export function hasActivePerk(state: GameState, id: PerkId): boolean {
  return state.activePerks.some((perk) => perk.id === id && perk.remainingMs > 0);
}

export function activePerk(state: GameState, id: PerkId): ActivePerk | undefined {
  return state.activePerks.find((perk) => perk.id === id && perk.remainingMs > 0);
}

export function perkEffectScale(state: GameState): number {
  return state.activeJoker?.id === "effetsDoubles" && state.activeJoker.remainingMs > 0 ? 2 : 1;
}

export function perkMoveSpeedFactor(state: GameState): number {
  return hasActivePerk(state, "surchargeMoteur") ? 1 + PERK_SPEED_BONUS * perkEffectScale(state) : 1;
}

export function perkFireRateFactor(state: GameState): number {
  return hasActivePerk(state, "cadenceMax") ? 1 + PERK_CADENCE_BONUS * perkEffectScale(state) : 1;
}

export function playerWalkSpeed(state: GameState, jammerFactor: number): number {
  return state.player.moveSpeed * jammerFactor * perkMoveSpeedFactor(state);
}

export function applyPlayerDamage(state: GameState, rawDamage: number): number {
  const incoming = incomingPlayerDamage(state, rawDamage);
  if (incoming <= 0) {
    return 0;
  }

  let leftover = incoming;
  const shield = activePerk(state, "bouclier");
  if (shield && shield.shieldHp > 0) {
    const absorbed = Math.min(shield.shieldHp, leftover);
    shield.shieldHp -= absorbed;
    leftover -= absorbed;
    if (shield.shieldHp <= 0) {
      shield.remainingMs = 0;
      shield.shieldHp = 0;
    }
  }

  if (leftover <= 0) {
    pruneExpiredPerks(state);
    return 0;
  }

  const before = state.player.hp;
  state.player.hp = Math.max(0, before - leftover);
  pruneExpiredPerks(state);
  return before - state.player.hp;
}

function pruneExpiredPerks(state: GameState): void {
  state.activePerks = state.activePerks.filter((perk) => perk.remainingMs > 0 && (perk.id !== "bouclier" || perk.shieldHp > 0));
}

function lootTooClose(
  x: number,
  y: number,
  radius: number,
  items: ReadonlyArray<{ x: number; y: number; radius: number }>,
): boolean {
  for (const item of items) {
    const minSep = radius + item.radius + PERK_LOOT_CLEARANCE_PX;
    if (distSq(x, y, item.x, item.y) < minSep * minSep) {
      return true;
    }
  }
  return false;
}

function perkPlacementClear(state: GameState, x: number, y: number, radius: number): boolean {
  if (!isClearOfObstacles(state, x, y, radius)) {
    return false;
  }
  return (
    !lootTooClose(x, y, radius, state.gems) &&
    !lootTooClose(x, y, radius, state.scrapDrops) &&
    !lootTooClose(x, y, radius, state.nanorepairs) &&
    !lootTooClose(x, y, radius, state.perks)
  );
}

function placePerkDrop(
  state: GameState,
  originX: number,
  originY: number,
  radius: number,
): { x: number; y: number } {
  const headings = [
    PERK_DROP_ANGLE,
    PERK_DROP_ANGLE + Math.PI,
    PERK_DROP_ANGLE + Math.PI / 2,
    PERK_DROP_ANGLE - Math.PI / 2,
    PERK_DROP_ANGLE + Math.PI / 4,
    PERK_DROP_ANGLE - Math.PI / 4,
    0,
    Math.PI,
  ];
  for (const heading of headings) {
    const clamped = clampPointToArena(
      originX + Math.cos(heading) * PERK_DROP_SPREAD_PX,
      originY + Math.sin(heading) * PERK_DROP_SPREAD_PX,
      radius,
    );
    const placed = placeClearOfObstacles(state, clamped.x, clamped.y, radius);
    if (perkPlacementClear(state, placed.x, placed.y, radius)) {
      return placed;
    }
  }

  const fallback = clampPointToArena(originX, originY - PERK_DROP_SPREAD_PX, radius);
  return placeClearOfObstacles(state, fallback.x, fallback.y, radius);
}

function pickPerkId(state: GameState): PerkId {
  return perkIdFromRoll(state.rng.next());
}

export function spawnPerkDrop(
  state: GameState,
  perkId: PerkId,
  originX: number,
  originY: number,
): PerkDrop | null {
  if (state.perks.length >= MAX_GROUND_PERKS) {
    return null;
  }
  const radius = perkDropRadius(perkId);
  const position = placePerkDrop(state, originX, originY, radius);
  const drop: PerkDrop = {
    id: nextEntityId(state),
    perkId,
    x: position.x,
    y: position.y,
    radius,
    lifeMs: PERK_LIFE_MS,
  };
  state.perks.push(drop);
  return drop;
}

export function maybeDropPerk(state: GameState, enemy: EnemyState): void {
  if (state.perkDropCooldownMs > 0 || state.perks.length >= MAX_GROUND_PERKS) {
    return;
  }
  const chance = perkDropChance(enemy.isElite, isMiniBossId(enemy.defId), isBigBossId(enemy.defId));
  if (state.rng.next() >= chance) {
    return;
  }
  const drop = spawnPerkDrop(state, pickPerkId(state), enemy.x, enemy.y);
  if (drop) {
    state.perkDropCooldownMs = PERK_DROP_COOLDOWN_MS;
  }
}

export function spawnPerkNearPlayer(state: GameState, perkId?: PerkId): PerkDrop | null {
  if (state.status !== "playing") {
    return null;
  }
  if (state.perks.length >= MAX_GROUND_PERKS) {
    state.perks.shift();
  }
  const id = perkId ?? nextDevPerkId(state);
  const angle = Math.atan2(state.player.facingY, state.player.facingX);
  const originX = state.player.x + Math.cos(angle) * PERK_DEV_SPAWN_DIST;
  const originY = state.player.y + Math.sin(angle) * PERK_DEV_SPAWN_DIST;
  return spawnPerkDrop(state, id, originX, originY);
}

function nextDevPerkId(state: GameState): PerkId {
  const current = state.devPerkCycleId;
  const next = current === null ? (PERK_IDS[0] ?? "surchargeMoteur") : nextCycle(current);
  state.devPerkCycleId = next;
  return next;
}

function nextCycle(current: PerkId): PerkId {
  const index = PERK_IDS.indexOf(current);
  return PERK_IDS[(index + 1) % PERK_IDS.length] ?? "surchargeMoteur";
}

export function activateTimedPerk(state: GameState, id: PerkId): void {
  if (id === "jackpot" || id === "joker") {
    return;
  }
  const def = perkDef(id);
  const existing = state.activePerks.find((perk) => perk.id === id);
  const shieldHp = id === "bouclier" ? perkShieldHp(state.player.maxHp, perkEffectScale(state)) : 0;
  if (existing) {
    existing.remainingMs = def.durationMs;
    existing.durationMs = def.durationMs;
    existing.shieldHp = shieldHp;
    existing.shieldMaxHp = shieldHp;
    return;
  }
  state.activePerks.push({
    id,
    remainingMs: def.durationMs,
    durationMs: def.durationMs,
    shieldHp,
    shieldMaxHp: shieldHp,
  });
}

export function refreshActiveTimedPerks(state: GameState): void {
  for (const perk of state.activePerks) {
    if (perk.remainingMs <= 0) {
      continue;
    }
    const def = perkDef(perk.id);
    perk.remainingMs = def.durationMs;
    perk.durationMs = def.durationMs;
    if (perk.id === "bouclier") {
      const shieldHp = perkShieldHp(state.player.maxHp, perkEffectScale(state));
      perk.shieldHp = shieldHp;
      perk.shieldMaxHp = shieldHp;
    }
  }
}

function pickupPerk(state: GameState, drop: PerkDrop): void {
  if (drop.perkId === "jackpot") {
    startJackpotRoll(state);
    return;
  }
  if (drop.perkId === "joker") {
    pickupJoker(state);
    return;
  }
  activateTimedPerk(state, drop.perkId);
  spawnRunToast(
    state,
    state.player.x,
    state.player.y - state.player.radius - 18,
    formatPerkPickupToast(drop.perkId),
    PERK_TOAST_LIFE_MS,
  );
}

export function forceJackpotNearPlayer(state: GameState): PerkDrop | null {
  if (state.status !== "playing") {
    return null;
  }
  state.forcedJackpotTier = "jackpot";
  return spawnPerkNearPlayer(state, "jackpot");
}

export function spawnJokerNearPlayer(state: GameState): PerkDrop | null {
  if (state.status !== "playing") {
    return null;
  }
  if (state.devJokerOutcome) {
    state.forcedJokerOutcome = state.devJokerOutcome;
  }
  return spawnPerkNearPlayer(state, "joker");
}

export function tickGroundPerks(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  const remaining: Array<PerkDrop> = [];
  for (const drop of state.perks) {
    drop.lifeMs -= dtMs;
    if (drop.lifeMs <= 0) {
      continue;
    }
    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        drop.x,
        drop.y,
        drop.radius + PERK_PICKUP_PAD,
      )
    ) {
      pickupPerk(state, drop);
      continue;
    }
    remaining.push(drop);
  }
  state.perks = remaining;
}

export function tickActivePerks(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  for (const perk of state.activePerks) {
    perk.remainingMs = Math.max(0, perk.remainingMs - dtMs);
  }
  pruneExpiredPerks(state);
}

export function tickPerkDropCooldown(state: GameState, dt: number): void {
  state.perkDropCooldownMs = Math.max(0, state.perkDropCooldownMs - dt * 1000);
}

export function perkGroundVisual(
  drop: PerkDrop,
  timeMs: number,
): { bobY: number; glow: number; fade: number; ringRatio: number; showRing: boolean } {
  const fade = drop.lifeMs >= PERK_FADE_MS ? 1 : Math.max(0, drop.lifeMs / PERK_FADE_MS);
  const bobY = Math.sin(timeMs / 420 + drop.id * 0.7) * 3.4;
  const glowPeriod = drop.perkId === "joker" ? 920 : 560;
  const glow = 0.26 + 0.08 * Math.sin(timeMs / glowPeriod + drop.id);
  return {
    bobY,
    glow,
    fade,
    ringRatio: fade,
    showRing: drop.lifeMs < PERK_FADE_MS,
  };
}
