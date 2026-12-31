import type { GameState } from "./engine/types";
import {
  applyRunCredits,
  applyRunMastery,
  applyRunResult,
  applyVictoryTierUnlock,
  writeSave,
} from "./save";
import type { SaveData } from "./save/schema";
import type { StorageLike } from "./save/storage";

export interface PersistEndedRunResult {
  save: SaveData;
  recordedRunEnd: boolean;
  justUnlockedTier2: boolean;
}

/** Persiste une fin de run une seule fois : stats, maîtrise, Crédits, palier. */
export function persistEndedRun(
  save: SaveData,
  state: GameState,
  recordedRunEnd: boolean,
  storage?: StorageLike,
): PersistEndedRunResult {
  if (recordedRunEnd) {
    return { save, recordedRunEnd: true, justUnlockedTier2: false };
  }

  let next = applyRunResult(save, { kills: state.kills, timeMs: state.timeMs });
  next = applyRunMastery(next, state.weaponMastery, state.chassisMastery);
  next = applyRunCredits(next, {
    credits: state.credits,
    tier: state.tier,
    miniBossFirstKill: state.runBossFirstKillClaimed.miniBoss,
    bigBossFirstKill: state.runBossFirstKillClaimed.bigBoss,
  });

  let justUnlockedTier2 = false;
  if (state.status === "victory") {
    const unlocked = applyVictoryTierUnlock(next, state.tier);
    next = unlocked.save;
    justUnlockedTier2 = unlocked.justUnlockedTier2;
  }

  try {
    if (storage) {
      writeSave(next, storage);
    } else {
      writeSave(next);
    }
  } catch {
    // Quota, mode privé, ou stockage indisponible : la run reste jouable.
  }

  return { save: next, recordedRunEnd: true, justUnlockedTier2 };
}
