import {
  APOCALYPSE_KILL_SCRAP_MULT,
  APOCALYPSE_KILL_XP_MULT,
  DEMON_ENEMY_ID,
  DEMON_OBJECT_POOL,
  DEMON_PLACE_ATTEMPTS,
  DEMON_RADIUS,
  DEMON_REWARD_CHESTS,
  DEMON_REWARD_PACKETS,
  DEMON_SPAWN_DIST,
  JOKER_BANNER_MS,
  JOKER_BASIC_PERK_IDS,
  JOKER_DOUBLE_FACTOR,
  MEDOC_VISUAL_FADE_MS,
  MEDOC_XP_MULT,
  SCRAP_RADIUS,
  enemyScrapMultiplier,
  getScrapChestCost,
  isJokerOutcomeId,
  jokerOutcomeDef,
  jokerOutcomeFromRoll,
  nextJokerOutcomeId,
  perkShieldHp,
  scaledScrapAmount,
} from "../data";
import type { JokerOutcomeId } from "../data/joker";
import type { TimedPerkId } from "../data/perks";
import { clampPointToArena } from "./arenaClamp";
import { grantRunObject } from "./chests";
import { nextEntityId } from "./ids";
import { placeClearOfObstacles } from "./obstacles";
import { activateTimedPerk, refreshActiveTimedPerks } from "./perks";
import { spawnEnemy } from "./spawn";
import type { ActiveJoker, EnemyState, GameState } from "./types";

export function isDemonEnemy(enemy: EnemyState): boolean {
  return enemy.defId === DEMON_ENEMY_ID;
}

export function livingDemon(state: GameState): EnemyState | undefined {
  return state.enemies.find((enemy) => isDemonEnemy(enemy) && enemy.hp > 0);
}

export function isJokerOutcomeActive(state: GameState, id?: JokerOutcomeId): boolean {
  const active = state.activeJoker;
  if (!active || active.remainingMs <= 0) {
    return false;
  }
  return id === undefined ? true : active.id === id;
}

export function perkEffectScale(state: GameState): number {
  return isJokerOutcomeActive(state, "effetsDoubles") ? JOKER_DOUBLE_FACTOR : 1;
}

export function jokerKillXpFactor(state: GameState): number {
  return isJokerOutcomeActive(state, "apocalypse") ? APOCALYPSE_KILL_XP_MULT : 1;
}

export function jokerKillScrapFactor(state: GameState): number {
  return isJokerOutcomeActive(state, "apocalypse") ? APOCALYPSE_KILL_SCRAP_MULT : 1;
}

export function jokerRunXpFactor(state: GameState): number {
  return isJokerOutcomeActive(state, "medoc") ? MEDOC_XP_MULT : 1;
}

export function isMedocActive(state: GameState): boolean {
  return isJokerOutcomeActive(state, "medoc");
}

export function invertMoveIfMedoc(
  state: GameState,
  input: { x: number; y: number; dash?: boolean; interact?: boolean },
): { x: number; y: number; dash?: boolean; interact?: boolean } {
  if (!isMedocActive(state)) {
    return input;
  }
  return {
    ...input,
    x: -input.x,
    y: -input.y,
  };
}

export function medocVisualFade(state: GameState): number {
  const active = state.activeJoker;
  if (!active || active.id !== "medoc") {
    return 0;
  }
  if (active.remainingMs > 0) {
    const fadeIn = Math.min(1, active.elapsedMs / MEDOC_VISUAL_FADE_MS);
    const fadeOut = Math.min(1, active.remainingMs / MEDOC_VISUAL_FADE_MS);
    return Math.max(0, Math.min(fadeIn, fadeOut));
  }
  if (active.visualFadeMs <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, active.visualFadeMs / MEDOC_VISUAL_FADE_MS));
}

function showJokerBanner(state: GameState, title: string, detail: string): void {
  state.jokerBanner = title;
  state.jokerBannerDetail = detail;
  state.jokerBannerMs = JOKER_BANNER_MS;
}

function pickOutcome(state: GameState): JokerOutcomeId {
  if (state.forcedJokerOutcome && isJokerOutcomeId(state.forcedJokerOutcome)) {
    const forced = state.forcedJokerOutcome;
    state.forcedJokerOutcome = null;
    return forced;
  }
  return jokerOutcomeFromRoll(state.rng.next());
}

function pickBasicPerk(state: GameState): TimedPerkId {
  const index = Math.min(
    JOKER_BASIC_PERK_IDS.length - 1,
    Math.floor(state.rng.next() * JOKER_BASIC_PERK_IDS.length),
  );
  return JOKER_BASIC_PERK_IDS[index] ?? "surchargeMoteur";
}

function spawnDemon(state: GameState): EnemyState {
  const radius = DEMON_RADIUS;
  for (let attempt = 0; attempt < DEMON_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const clamped = clampPointToArena(
      state.player.x + Math.cos(angle) * DEMON_SPAWN_DIST,
      state.player.y + Math.sin(angle) * DEMON_SPAWN_DIST,
      radius,
    );
    const placed = placeClearOfObstacles(state, clamped.x, clamped.y, radius);
    const demon = spawnEnemy(state, DEMON_ENEMY_ID, placed.x, placed.y);
    demon.hp = demon.maxHp;
    return demon;
  }
  const fallback = clampPointToArena(state.player.x + DEMON_SPAWN_DIST, state.player.y, radius);
  const placed = placeClearOfObstacles(state, fallback.x, fallback.y, radius);
  return spawnEnemy(state, DEMON_ENEMY_ID, placed.x, placed.y);
}

function spawnRewardScraps(state: GameState, amount: number, packets: number): void {
  const safePackets = Math.max(1, packets);
  const base = Math.max(1, Math.floor(amount / safePackets));
  let remaining = Math.max(1, amount);
  for (let i = 0; i < safePackets; i += 1) {
    const leftoverSlots = safePackets - i;
    const value = i === safePackets - 1 ? remaining : Math.min(remaining - (leftoverSlots - 1), base);
    remaining -= value;
    const angle = (i * Math.PI * 2) / safePackets - Math.PI / 2;
    const dist = 32 + (i % 3) * 10;
    const clamped = clampPointToArena(
      state.player.x + Math.cos(angle) * dist,
      state.player.y + Math.sin(angle) * dist,
      SCRAP_RADIUS,
    );
    const placed = placeClearOfObstacles(state, clamped.x, clamped.y, SCRAP_RADIUS);
    state.scrapDrops.push({
      id: nextEntityId(state),
      x: placed.x,
      y: placed.y,
      value: Math.max(1, value),
      radius: SCRAP_RADIUS,
    });
  }
}

export function demonSurvivalScrapAmount(state: GameState): number {
  const chestCost = getScrapChestCost(state.chestsOpened);
  const multiplier = enemyScrapMultiplier(state.tier, state.timeMs, false);
  return scaledScrapAmount(chestCost * DEMON_REWARD_CHESTS, multiplier);
}

function grantDemonSurvivalReward(state: GameState): void {
  spawnRewardScraps(state, demonSurvivalScrapAmount(state), DEMON_REWARD_PACKETS);
  const pool = DEMON_OBJECT_POOL;
  const objectId = pool[Math.floor(state.rng.next() * pool.length)] ?? pool[0];
  if (objectId) {
    grantRunObject(state, objectId);
  }
}

function dismissDemon(state: GameState, reward: boolean): void {
  state.enemies = state.enemies.filter((enemy) => !isDemonEnemy(enemy));
  if (reward && state.player.hp > 0 && state.status === "playing") {
    grantDemonSurvivalReward(state);
  }
}

function restoreShieldAfterDouble(state: GameState): void {
  const shield = state.activePerks.find((perk) => perk.id === "bouclier" && perk.remainingMs > 0);
  if (!shield) {
    return;
  }
  const normalMax = perkShieldHp(state.player.maxHp, 1);
  shield.shieldMaxHp = normalMax;
  shield.shieldHp = Math.min(shield.shieldHp, normalMax);
}

function beginOutcome(state: GameState, id: JokerOutcomeId, extended: boolean): ActiveJoker {
  const def = jokerOutcomeDef(id);
  const runtime: ActiveJoker = {
    id,
    remainingMs: def.durationMs,
    durationMs: def.durationMs,
    elapsedMs: 0,
    visualFadeMs: 0,
    demonEnemyId: null,
  };
  state.activeJoker = runtime;

  if (id === "effetsDoubles") {
    refreshActiveTimedPerks(state);
    activateTimedPerk(state, pickBasicPerk(state));
    const shield = state.activePerks.find((perk) => perk.id === "bouclier");
    if (shield) {
      const doubled = perkShieldHp(state.player.maxHp, JOKER_DOUBLE_FACTOR);
      shield.shieldHp = doubled;
      shield.shieldMaxHp = doubled;
    }
  } else if (id === "demon") {
    const demon = spawnDemon(state);
    runtime.demonEnemyId = demon.id;
  }

  const detail = extended ? `${def.description} Durée prolongée.` : def.description;
  showJokerBanner(state, def.banner, detail);
  return runtime;
}

function endOutcome(state: GameState, survivedDemon: boolean): void {
  const active = state.activeJoker;
  if (!active) {
    return;
  }
  if (active.id === "demon") {
    dismissDemon(state, survivedDemon);
  }
  if (active.id === "effetsDoubles") {
    restoreShieldAfterDouble(state);
  }
  if (active.id === "medoc") {
    active.remainingMs = 0;
    active.visualFadeMs = MEDOC_VISUAL_FADE_MS;
    return;
  }
  state.activeJoker = null;
}

export function startJokerOutcome(state: GameState, forced?: JokerOutcomeId): ActiveJoker {
  if (isJokerOutcomeActive(state) && state.activeJoker) {
    const current = state.activeJoker;
    current.remainingMs = current.durationMs;
    current.elapsedMs = 0;
    if (current.id === "demon") {
      const demon = livingDemon(state);
      if (demon) {
        demon.hp = demon.maxHp;
      } else {
        const spawned = spawnDemon(state);
        current.demonEnemyId = spawned.id;
      }
    }
    if (current.id === "effetsDoubles") {
      refreshActiveTimedPerks(state);
    }
    const def = jokerOutcomeDef(current.id);
    showJokerBanner(state, def.banner, `${def.description} Durée prolongée.`);
    return current;
  }

  if (state.activeJoker?.id === "medoc") {
    state.activeJoker = null;
  }

  const id = forced ?? pickOutcome(state);
  return beginOutcome(state, id, false);
}

export function pickupJoker(state: GameState): void {
  startJokerOutcome(state);
}

export function cycleForcedJokerOutcome(state: GameState): JokerOutcomeId | null {
  const next = nextJokerOutcomeId(state.devJokerOutcome);
  state.devJokerOutcome = next;
  state.forcedJokerOutcome = next;
  return next;
}

export function tickJoker(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  if (state.jokerBannerMs > 0) {
    state.jokerBannerMs = Math.max(0, state.jokerBannerMs - dtMs);
    if (state.jokerBannerMs <= 0) {
      state.jokerBanner = null;
      state.jokerBannerDetail = null;
    }
  }

  const active = state.activeJoker;
  if (!active) {
    return;
  }

  if (active.remainingMs > 0) {
    active.elapsedMs += dtMs;
    active.remainingMs = Math.max(0, active.remainingMs - dtMs);
    if (active.id === "demon") {
      const demon = livingDemon(state);
      if (demon) {
        demon.hp = demon.maxHp;
      }
    }
    if (active.remainingMs <= 0) {
      endOutcome(state, state.player.hp > 0 && state.status === "playing");
    }
    return;
  }

  if (active.id === "medoc" && active.visualFadeMs > 0) {
    active.visualFadeMs = Math.max(0, active.visualFadeMs - dtMs);
    if (active.visualFadeMs <= 0) {
      state.activeJoker = null;
    }
  }
}

export function clearJokerOnRunEnd(state: GameState): void {
  if (state.activeJoker?.id === "demon") {
    dismissDemon(state, false);
  }
  state.activeJoker = null;
  state.jokerBanner = null;
  state.jokerBannerDetail = null;
  state.jokerBannerMs = 0;
}
