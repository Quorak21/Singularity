import {
  JACKPOT_BANNER_MS,
  JACKPOT_COIN_GRAVITY,
  JACKPOT_COIN_LIFE_MS,
  JACKPOT_DISPLAY_MS,
  JACKPOT_REEL_STOP_MS,
  JACKPOT_RESULT_FADE_MS,
  JACKPOT_RESULT_HOLD_MS,
  JACKPOT_ROLL_MS,
  JACKPOT_SYMBOLS,
  JACKPOT_TOAST_LIFE_MS,
  SCRAP_RADIUS,
  enemyScrapMultiplier,
  formatJackpotScrapToast,
  getScrapChestCost,
  jackpotReelsForTier,
  jackpotTierDef,
  jackpotTierFromRoll,
  scaledScrapAmount,
} from "../data";
import type { JackpotSymbolId, JackpotTierId } from "../data/perks";
import { clampPointToArena } from "./arenaClamp";
import { spawnRunToast } from "./fx";
import { nextEntityId } from "./ids";
import { placeClearOfObstacles } from "./obstacles";
import type { GameState, JackpotRoll } from "./types";

export function jackpotScrapAmount(
  tier: JackpotTierId,
  chestsOpened: number,
  scrapMultiplier: number,
): number {
  const chestCost = getScrapChestCost(chestsOpened);
  const base = chestCost * jackpotTierDef(tier).chestMult;
  return scaledScrapAmount(base, scrapMultiplier);
}

export function currentJackpotScrapMultiplier(state: GameState): number {
  return enemyScrapMultiplier(state.tier, state.timeMs, false);
}

export function jackpotReelStopped(roll: JackpotRoll, reelIndex: number): boolean {
  const stopAt = JACKPOT_REEL_STOP_MS[reelIndex] ?? JACKPOT_ROLL_MS;
  return roll.elapsedMs >= stopAt;
}

export function jackpotReelSymbol(roll: JackpotRoll, reelIndex: number): JackpotSymbolId {
  if (jackpotReelStopped(roll, reelIndex)) {
    return roll.reels[reelIndex] ?? "chip";
  }
  const cycle = Math.floor(roll.elapsedMs / 180 + reelIndex) % JACKPOT_SYMBOLS.length;
  return JACKPOT_SYMBOLS[cycle] ?? "scrap";
}

export function jackpotReelOffset(roll: JackpotRoll, reelIndex: number): number {
  if (jackpotReelStopped(roll, reelIndex)) {
    return 0;
  }
  return (roll.elapsedMs * (0.18 + reelIndex * 0.04)) % 36;
}

export function jackpotResultVisible(roll: JackpotRoll): boolean {
  return roll.elapsedMs >= JACKPOT_ROLL_MS || roll.payoutDone;
}

export function jackpotDisplayFade(roll: JackpotRoll): number {
  const fadeStart = JACKPOT_ROLL_MS + JACKPOT_RESULT_HOLD_MS;
  if (roll.elapsedMs <= fadeStart) {
    return 1;
  }
  if (JACKPOT_RESULT_FADE_MS <= 0) {
    return 0;
  }
  const t = (roll.elapsedMs - fadeStart) / JACKPOT_RESULT_FADE_MS;
  return Math.max(0, Math.min(1, 1 - t));
}

function pickJackpotTier(state: GameState): JackpotTierId {
  if (state.forcedJackpotTier) {
    const forced = state.forcedJackpotTier;
    state.forcedJackpotTier = null;
    return forced;
  }
  return jackpotTierFromRoll(state.rng.next());
}

function spawnJackpotCoins(state: GameState, packets: number): void {
  const count = Math.max(6, packets + 2);
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + ((i / Math.max(1, count - 1)) - 0.5) * Math.PI * 1.15;
    const speed = 90 + (i % 4) * 28;
    state.jackpotCoins.push({
      id: nextEntityId(state),
      x: state.player.x,
      y: state.player.y - 8,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      groundY: state.player.y + 18 + (i % 3) * 4,
      bounces: 0,
      lifeMs: JACKPOT_COIN_LIFE_MS,
      maxLifeMs: JACKPOT_COIN_LIFE_MS,
    });
  }
}

function spawnJackpotScraps(state: GameState, amount: number, packets: number): void {
  const safePackets = Math.max(1, packets);
  const base = Math.max(1, Math.floor(amount / safePackets));
  let remaining = Math.max(1, amount);
  for (let i = 0; i < safePackets; i += 1) {
    const leftoverSlots = safePackets - i;
    const value = i === safePackets - 1 ? remaining : Math.min(remaining - (leftoverSlots - 1), base);
    remaining -= value;
    const angle = (i * Math.PI * 2) / safePackets - Math.PI / 2;
    const dist = 28 + (i % 3) * 10;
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

export function settleJackpotPayout(state: GameState): void {
  const roll = state.jackpotRoll;
  if (!roll || roll.payoutDone) {
    return;
  }
  roll.payoutDone = true;
  const def = jackpotTierDef(roll.tier);
  spawnJackpotScraps(state, roll.amount, def.packets);
  spawnJackpotCoins(state, def.packets);
  spawnRunToast(
    state,
    state.player.x,
    state.player.y - state.player.radius - 22,
    formatJackpotScrapToast(roll.amount),
    JACKPOT_TOAST_LIFE_MS,
  );
  state.jackpotBanner = def.banner;
  state.jackpotBannerMs = JACKPOT_BANNER_MS;
}

export function startJackpotRoll(state: GameState): JackpotRoll {
  if (state.jackpotRoll && !state.jackpotRoll.payoutDone) {
    settleJackpotPayout(state);
  }
  const tier = pickJackpotTier(state);
  const amount = jackpotScrapAmount(tier, state.chestsOpened, currentJackpotScrapMultiplier(state));
  const roll: JackpotRoll = {
    remainingMs: JACKPOT_DISPLAY_MS,
    durationMs: JACKPOT_DISPLAY_MS,
    elapsedMs: 0,
    tier,
    amount,
    reels: jackpotReelsForTier(tier, state.nextId),
    payoutDone: false,
  };
  state.jackpotRoll = roll;
  return roll;
}

function tickJackpotCoins(state: GameState, dt: number): void {
  const remaining: typeof state.jackpotCoins = [];
  for (const coin of state.jackpotCoins) {
    coin.lifeMs -= dt * 1000;
    if (coin.lifeMs <= 0) {
      continue;
    }
    coin.vy += JACKPOT_COIN_GRAVITY * dt;
    coin.x += coin.vx * dt;
    coin.y += coin.vy * dt;
    if (coin.y >= coin.groundY && coin.vy > 0) {
      coin.y = coin.groundY;
      coin.vy *= -0.42;
      coin.vx *= 0.72;
      coin.bounces += 1;
      if (coin.bounces >= 3 || Math.abs(coin.vy) < 28) {
        coin.vy = 0;
        coin.vx *= 0.4;
      }
    }
    remaining.push(coin);
  }
  state.jackpotCoins = remaining;
}

export function tickJackpot(state: GameState, dt: number): void {
  tickJackpotCoins(state, dt);
  if (state.jackpotBannerMs > 0) {
    state.jackpotBannerMs = Math.max(0, state.jackpotBannerMs - dt * 1000);
    if (state.jackpotBannerMs <= 0) {
      state.jackpotBanner = null;
    }
  }
  const roll = state.jackpotRoll;
  if (!roll) {
    return;
  }
  const dtMs = dt * 1000;
  roll.elapsedMs += dtMs;
  roll.remainingMs = Math.max(0, roll.remainingMs - dtMs);
  if (roll.elapsedMs >= JACKPOT_ROLL_MS) {
    settleJackpotPayout(state);
  }
  if (roll.remainingMs <= 0 || jackpotDisplayFade(roll) <= 0) {
    state.jackpotRoll = null;
  }
}

export function jackpotCoinFade(lifeMs: number, maxLifeMs: number): number {
  if (maxLifeMs <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, lifeMs / maxLifeMs));
}
