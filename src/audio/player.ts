import { SFX_PAUSE_DUCK } from "../data/sfx";
import type { SfxCue } from "../engine/types";
import { createSfxGate } from "./mixer";
import { loadAudioSettings, saveAudioSettings } from "./settings";
import type { AudioSettings, SettingsStorage } from "./settings";
import { synthesizeSfx } from "./synth";

export interface AudioPlayer {
  unlock: () => void;
  playCues: (cues: ReadonlyArray<SfxCue>) => void;
  setPaused: (paused: boolean) => void;
  getSettings: () => AudioSettings;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
  toggleMute: () => boolean;
}

function audioContextCtor(): (typeof AudioContext) | null {
  const scope = globalThis as typeof globalThis & {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

export function createAudioPlayer(storage?: SettingsStorage | null): AudioPlayer {
  let settings = loadAudioSettings(storage);
  const gate = createSfxGate();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let paused = false;

  const applyMaster = (): void => {
    if (!master || !ctx) {
      return;
    }
    const duck = paused ? SFX_PAUSE_DUCK : 1;
    const gain = settings.muted ? 0 : settings.masterVolume * duck;
    master.gain.setTargetAtTime(gain, ctx.currentTime, 0.03);
  };

  const ensureContext = (): AudioContext | null => {
    if (ctx) {
      return ctx;
    }
    const Ctor = audioContextCtor();
    if (!Ctor) {
      return null;
    }
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.12;
    master = ctx.createGain();
    master.connect(compressor);
    compressor.connect(ctx.destination);
    applyMaster();
    return ctx;
  };

  return {
    unlock(): void {
      const audio = ensureContext();
      if (audio && audio.state === "suspended") {
        void audio.resume();
      }
    },
    playCues(cues: ReadonlyArray<SfxCue>): void {
      if (settings.muted || cues.length === 0) {
        return;
      }
      const audio = ensureContext();
      if (!audio || !master) {
        return;
      }
      const nowMs = audio.currentTime * 1000;
      for (const cue of cues) {
        if (!gate.tryAcquire(cue.id, nowMs)) {
          continue;
        }
        const durationMs = synthesizeSfx(audio, master, cue.id, cue.pitch);
        const releaseAt = durationMs + 40;
        setTimeout(() => {
          gate.release(cue.id);
        }, releaseAt);
      }
    },
    setPaused(next: boolean): void {
      paused = next;
      applyMaster();
    },
    getSettings(): AudioSettings {
      return { ...settings };
    },
    setVolume(volume: number): void {
      settings = { ...settings, masterVolume: Math.min(1, Math.max(0, volume)) };
      saveAudioSettings(settings, storage);
      applyMaster();
    },
    setMuted(muted: boolean): void {
      settings = { ...settings, muted };
      saveAudioSettings(settings, storage);
      applyMaster();
    },
    toggleMute(): boolean {
      this.setMuted(!settings.muted);
      return settings.muted;
    },
  };
}
