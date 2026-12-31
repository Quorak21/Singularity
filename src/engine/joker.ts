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
  DEMON_SPAWN_MIN_DIST,
  JOKER_BANNER_MS,
  JOKER_OUTCOME_IDS,
  MEDOC_VISUAL_FADE_MS,
  MEDOC_XP_MULT,
  SURPUISSANCE_DAMAGE_MULT,
  SURPUISSANCE_SIZE_MULT,
  enemyScrapMultiplier,
  getScrapChestCost,
  isJokerOutcomeId,
  jokerOutcomeDef,
  jokerOutcomeFromRollAmong,
  nextJokerOutcomeId,
  scaledScrapAmount,
} from "../data";
import type { JokerOutcomeId } from "../data/joker";
import { clampPointToArena } from "./arenaClamp";
import { grantRunObject } from "./chests";
import { distSq } from "./math";
import { isClearOfObstacles, placeClearOfObstacles } from "./obstacles";
import { spawnScrapBurst } from "./scrapBurst";
import { spawnEnemy } from "./spawn";
import type { ActiveJoker, EnemyState, GameState } from "./types";

export function isDemonEnemy(enemy: EnemyState): boolean {
  return enemy.defId === DEMON_ENEMY_ID;
}

export function livingDemon(state: GameState): EnemyState | undefined {
  return state.enemies.find((enemy) => isDemonEnemy(enemy) && enemy.hp > 0);
}

export function activeJokerOutcome(state: GameState, id: JokerOutcomeId): ActiveJoker | undefined {
  return state.activeJokers.find((joker) => joker.id === id && joker.remainingMs > 0);
}

export function isJokerOutcomeActive(state: GameState, id?: JokerOutcomeId): boolean {
  if (id === undefined) {
    return state.activeJokers.some((joker) => joker.remainingMs > 0);
  }
  return activeJokerOutcome(state, id) !== undefined;
}

export function surpuissanceDamageFactor(state: GameState): number {
  return isJokerOutcomeActive(state, "surpuissance") ? SURPUISSANCE_DAMAGE_MULT : 1;
}

export function surpuissanceSizeFactor(state: GameState): number {
  return isJokerOutcomeActive(state, "surpuissance") ? SURPUISSANCE_SIZE_MULT : 1;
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
  const active = state.activeJokers.find((joker) => joker.id === "medoc");
  if (!active) {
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
  if (state.jokerBanner && state.jokerBannerMs > 0) {
    state.jokerBannerQueue.push({ title, detail });
    return;
  }
  state.jokerBanner = title;
  state.jokerBannerDetail = detail;
  state.jokerBannerMs = JOKER_BANNER_MS;
}

function advanceJokerBanner(state: GameState): void {
  const next = state.jokerBannerQueue.shift();
  if (!next) {
    state.jokerBanner = null;
    state.jokerBannerDetail = null;
    state.jokerBannerMs = 0;
    return;
  }
  state.jokerBanner = next.title;
  state.jokerBannerDetail = next.detail;
  state.jokerBannerMs = JOKER_BANNER_MS;
}

function inactiveOutcomeIds(state: GameState): Array<JokerOutcomeId> {
  return JOKER_OUTCOME_IDS.filter((id) => !isJokerOutcomeActive(state, id));
}

function pickOutcome(state: GameState, pool: ReadonlyArray<JokerOutcomeId>): JokerOutcomeId {
  if (state.forcedJokerOutcome && isJokerOutcomeId(state.forcedJokerOutcome)) {
    const forced = state.forcedJokerOutcome;
    state.forcedJokerOutcome = null;
    if (pool.includes(forced)) {
      return forced;
    }
  }
  return jokerOutcomeFromRollAmong(state.rng.next(), pool);
}

function demonMinSpawnDist(state: GameState): number {
  return Math.max(DEMON_SPAWN_MIN_DIST, state.player.radius + DEMON_RADIUS + 96);
}

function demonCandidate(
  state: GameState,
  angle: number,
  dist: number,
): { x: number; y: number; dist: number } | null {
  const radius = DEMON_RADIUS;
  const clamped = clampPointToArena(
    state.player.x + Math.cos(angle) * dist,
    state.player.y + Math.sin(angle) * dist,
    radius,
  );
  const placed = placeClearOfObstacles(state, clamped.x, clamped.y, radius);
  if (!isClearOfObstacles(state, placed.x, placed.y, radius)) {
    return null;
  }
  const placedDist = Math.hypot(placed.x - state.player.x, placed.y - state.player.y);
  if (placedDist < demonMinSpawnDist(state)) {
    return null;
  }
  return { x: placed.x, y: placed.y, dist: placedDist };
}

function spawnDemon(state: GameState): EnemyState {
  const minDist = demonMinSpawnDist(state);
  let best: { x: number; y: number; dist: number } | null = null;
  const towardCenter = Math.atan2(-state.player.y, -state.player.x);
  for (let attempt = 0; attempt < DEMON_PLACE_ATTEMPTS; attempt += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const candidate =
      demonCandidate(state, angle, DEMON_SPAWN_DIST) ?? demonCandidate(state, angle, minDist);
    if (!candidate) {
      continue;
    }
    if (!best || candidate.dist > best.dist) {
      best = candidate;
    }
    if (candidate.dist >= DEMON_SPAWN_DIST - 40) {
      best = candidate;
      break;
    }
  }
  if (!best) {
    const fallbackAngle = Number.isFinite(towardCenter) ? towardCenter : 0;
    const fallback =
      demonCandidate(state, fallbackAngle, DEMON_SPAWN_DIST) ??
      demonCandidate(state, fallbackAngle, minDist);
    best = fallback ?? {
      x: state.player.x + Math.cos(fallbackAngle) * minDist,
      y: state.player.y + Math.sin(fallbackAngle) * minDist,
      dist: minDist,
    };
  }
  const demon = spawnEnemy(state, DEMON_ENEMY_ID, best.x, best.y);
  demon.hp = demon.maxHp;
  if (distSq(demon.x, demon.y, state.player.x, state.player.y) < minDist * minDist) {
    const placed = demonCandidate(state, towardCenter, minDist);
    if (placed) {
      demon.x = placed.x;
      demon.y = placed.y;
    }
  }
  return demon;
}

export function demonSurvivalScrapAmount(state: GameState): number {
  const chestCost = getScrapChestCost(state.chestsOpened);
  const multiplier = enemyScrapMultiplier(state.tier, state.timeMs, false);
  return scaledScrapAmount(chestCost * DEMON_REWARD_CHESTS, multiplier);
}

function grantDemonSurvivalReward(state: GameState): void {
  spawnScrapBurst(state, demonSurvivalScrapAmount(state), DEMON_REWARD_PACKETS, 32);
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

function beginOutcome(state: GameState, id: JokerOutcomeId): ActiveJoker {
  const def = jokerOutcomeDef(id);
  const runtime: ActiveJoker = {
    id,
    remainingMs: def.durationMs,
    durationMs: def.durationMs,
    elapsedMs: 0,
    visualFadeMs: 0,
    demonEnemyId: null,
  };
  state.activeJokers = state.activeJokers.filter((joker) => joker.id !== id);
  state.activeJokers.push(runtime);

  if (id === "demon") {
    const demon = spawnDemon(state);
    runtime.demonEnemyId = demon.id;
  }

  showJokerBanner(state, def.banner, def.description);
  return runtime;
}

function extendShortestOutcome(state: GameState): ActiveJoker {
  const living = state.activeJokers.filter((joker) => joker.remainingMs > 0);
  let shortest = living[0];
  for (const joker of living) {
    if (!shortest || joker.remainingMs < shortest.remainingMs) {
      shortest = joker;
    }
  }
  if (!shortest) {
    return beginOutcome(state, pickOutcome(state, JOKER_OUTCOME_IDS));
  }
  shortest.remainingMs = shortest.durationMs;
  shortest.elapsedMs = 0;
  if (shortest.id === "demon") {
    const demon = livingDemon(state);
    if (demon) {
      demon.hp = demon.maxHp;
    } else {
      const spawned = spawnDemon(state);
      shortest.demonEnemyId = spawned.id;
    }
  }
  const def = jokerOutcomeDef(shortest.id);
  showJokerBanner(state, def.banner, `${def.description} Durée prolongée.`);
  return shortest;
}

function endOutcome(state: GameState, active: ActiveJoker, survivedDemon: boolean): void {
  if (active.id === "demon") {
    dismissDemon(state, survivedDemon);
  }
  if (active.id === "medoc") {
    active.remainingMs = 0;
    active.visualFadeMs = MEDOC_VISUAL_FADE_MS;
    return;
  }
  state.activeJokers = state.activeJokers.filter((joker) => joker !== active);
}

export function startJokerOutcome(state: GameState, forced?: JokerOutcomeId): ActiveJoker {
  if (forced) {
    state.forcedJokerOutcome = forced;
  }
  const inactive = inactiveOutcomeIds(state);
  if (inactive.length === 0) {
    state.forcedJokerOutcome = null;
    return extendShortestOutcome(state);
  }
  const id = pickOutcome(state, inactive);
  return beginOutcome(state, id);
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
      advanceJokerBanner(state);
    }
  }

  const survivors: Array<ActiveJoker> = [];
  const ticking = [...state.activeJokers];
  for (const active of ticking) {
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
        endOutcome(state, active, state.player.hp > 0 && state.status === "playing");
        if (active.id === "medoc" && active.visualFadeMs > 0) {
          survivors.push(active);
        }
        continue;
      }
      survivors.push(active);
      continue;
    }
    if (active.id === "medoc" && active.visualFadeMs > 0) {
      active.visualFadeMs = Math.max(0, active.visualFadeMs - dtMs);
      if (active.visualFadeMs > 0) {
        survivors.push(active);
      }
    }
  }
  state.activeJokers = survivors;
}

export function settleDemonOnVictory(state: GameState): void {
  if (state.player.hp <= 0) {
    return;
  }
  if (isJokerOutcomeActive(state, "demon") || livingDemon(state)) {
    grantDemonSurvivalReward(state);
  }
}

export function clearJokerOnRunEnd(state: GameState): void {
  if (isJokerOutcomeActive(state, "demon") || livingDemon(state)) {
    dismissDemon(state, false);
  }
  state.activeJokers = [];
  state.jokerBanner = null;
  state.jokerBannerDetail = null;
  state.jokerBannerMs = 0;
  state.jokerBannerQueue = [];
}
