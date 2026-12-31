import { SCRAP_RADIUS } from "../data";
import { clampPointToArena } from "./arenaClamp";
import { nextEntityId } from "./ids";
import { placeClearOfObstacles } from "./obstacles";
import type { GameState } from "./types";

export function spawnScrapBurst(
  state: GameState,
  amount: number,
  packets: number,
  baseDist: number,
  distStep = 10,
  distCycle = 3,
): void {
  const safePackets = Math.max(1, packets);
  const base = Math.max(1, Math.floor(amount / safePackets));
  let remaining = Math.max(1, amount);
  for (let i = 0; i < safePackets; i += 1) {
    const leftoverSlots = safePackets - i;
    const value = i === safePackets - 1 ? remaining : Math.min(remaining - (leftoverSlots - 1), base);
    remaining -= value;
    const angle = (i * Math.PI * 2) / safePackets - Math.PI / 2;
    const dist = baseDist + (i % Math.max(1, distCycle)) * distStep;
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

export function collectGroundScraps(state: GameState): void {
  for (const scrap of state.scrapDrops) {
    state.scraps += Math.max(0, Math.floor(scrap.value));
  }
  state.scrapDrops = [];
}
