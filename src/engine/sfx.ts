import type { SfxId } from "../data/sfx";
import type { GameState, SfxCue } from "./types";

const MAX_QUEUED_SFX = 24;

export function queueSfx(state: GameState, id: SfxId, pitch = 1): void {
  if (state.sfxCues.length >= MAX_QUEUED_SFX) {
    return;
  }
  state.sfxCues.push({ id, pitch });
}

export function drainSfxCues(state: GameState): Array<SfxCue> {
  const cues = state.sfxCues;
  state.sfxCues = [];
  return cues;
}
