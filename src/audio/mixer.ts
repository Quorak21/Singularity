import { SFX, SFX_VOICE_LIMIT } from "../data/sfx";
import type { SfxId } from "../data/sfx";

export interface SfxGate {
  tryAcquire: (id: SfxId, nowMs: number) => boolean;
  release: (id: SfxId) => void;
  activeVoices: () => number;
  voicesFor: (id: SfxId) => number;
}

export function createSfxGate(): SfxGate {
  const lastPlayed = new Map<SfxId, number>();
  const voices = new Map<SfxId, number>();
  let active = 0;

  return {
    tryAcquire(id: SfxId, nowMs: number): boolean {
      const def = SFX[id];
      const last = lastPlayed.get(id) ?? Number.NEGATIVE_INFINITY;
      if (nowMs - last < def.cooldownMs) {
        return false;
      }
      const current = voices.get(id) ?? 0;
      if (current >= def.maxVoices || active >= SFX_VOICE_LIMIT) {
        return false;
      }
      lastPlayed.set(id, nowMs);
      voices.set(id, current + 1);
      active += 1;
      return true;
    },
    release(id: SfxId): void {
      const current = voices.get(id) ?? 0;
      if (current <= 0) {
        return;
      }
      voices.set(id, current - 1);
      active = Math.max(0, active - 1);
    },
    activeVoices(): number {
      return active;
    },
    voicesFor(id: SfxId): number {
      return voices.get(id) ?? 0;
    },
  };
}
