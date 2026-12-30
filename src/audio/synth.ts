import { SFX } from "../data/sfx";
import type { SfxId } from "../data/sfx";

function envGain(
  ctx: AudioContext,
  start: number,
  peak: number,
  duration: number,
): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  return gain;
}

function tone(
  ctx: AudioContext,
  dest: AudioNode,
  type: OscillatorType,
  freq: number,
  start: number,
  duration: number,
  peak: number,
): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  const gain = envGain(ctx, start, peak, duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  start: number,
  duration: number,
  peak: number,
  cutoff: number,
): void {
  const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff, start);
  const gain = envGain(ctx, start, peak, duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start);
  src.stop(start + duration + 0.02);
}

export function synthesizeSfx(
  ctx: AudioContext,
  dest: AudioNode,
  id: SfxId,
  pitch: number,
): number {
  const def = SFX[id];
  const start = ctx.currentTime;
  const duration = def.durationMs / 1000;
  const p = Math.max(0.7, Math.min(1.3, pitch));
  const g = def.gain;

  switch (id) {
    case "enemyHit":
      noiseBurst(ctx, dest, start, duration, g, 700);
      break;
    case "enemyDeath":
      tone(ctx, dest, "triangle", 160 * p, start, duration, g);
      noiseBurst(ctx, dest, start, duration, g * 0.6, 500);
      break;
    case "playerHurt":
      tone(ctx, dest, "sawtooth", 140 * p, start, duration, g * 0.55);
      tone(ctx, dest, "sine", 90 * p, start, duration, g);
      break;
    case "dash":
      noiseBurst(ctx, dest, start, duration, g, 800);
      tone(ctx, dest, "sine", 240 * p, start, duration, g * 0.4);
      break;
    case "levelUp":
      tone(ctx, dest, "triangle", 330 * p, start, duration, g);
      tone(ctx, dest, "sine", 495 * p, start + 0.08, duration * 0.7, g * 0.7);
      break;
    case "cardPick":
      tone(ctx, dest, "triangle", 300 * p, start, duration, g);
      break;
    case "chestOpen":
      tone(ctx, dest, "square", 120 * p, start, duration, g * 0.35);
      tone(ctx, dest, "sine", 240 * p, start + 0.06, duration * 0.7, g);
      break;
    case "radioTowerSuccess":
      tone(ctx, dest, "triangle", 280 * p, start, duration, g);
      tone(ctx, dest, "sine", 420 * p, start + 0.08, duration * 0.7, g * 0.7);
      break;
    case "challengeSuccess":
      tone(ctx, dest, "triangle", 300 * p, start, duration, g);
      tone(ctx, dest, "sine", 450 * p, start + 0.07, duration * 0.7, g * 0.65);
      break;
    case "challengeFail":
      tone(ctx, dest, "sine", 180 * p, start, duration, g);
      tone(ctx, dest, "triangle", 140 * p, start + 0.08, duration * 0.7, g * 0.55);
      break;
    case "eventLightning":
      noiseBurst(ctx, dest, start, duration, g, 1000);
      tone(ctx, dest, "sawtooth", 180 * p, start, duration, g * 0.4);
      break;
    case "eventOutage":
      tone(ctx, dest, "sine", 220 * p, start, duration, g);
      tone(ctx, dest, "sine", 110 * p, start + 0.12, duration * 0.8, g * 0.8);
      break;
    case "eventGravity":
      tone(ctx, dest, "sine", 90 * p, start, duration, g);
      tone(ctx, dest, "triangle", 150 * p, start + 0.1, duration * 0.7, g * 0.5);
      break;
    case "lightningStrike":
      noiseBurst(ctx, dest, start, duration, g, 1100);
      break;
    case "sniperCharge":
      tone(ctx, dest, "sine", 260 * p, start, duration, g);
      tone(ctx, dest, "triangle", 390 * p, start + 0.08, duration * 0.7, g * 0.45);
      break;
    case "victory":
      tone(ctx, dest, "triangle", 330 * p, start, duration, g);
      tone(ctx, dest, "sine", 440 * p, start + 0.12, duration * 0.7, g * 0.7);
      tone(ctx, dest, "sine", 550 * p, start + 0.24, duration * 0.5, g * 0.5);
      break;
    case "gameOver":
      tone(ctx, dest, "sine", 180 * p, start, duration, g);
      tone(ctx, dest, "triangle", 110 * p, start + 0.14, duration * 0.8, g * 0.7);
      break;
  }

  return def.durationMs;
}
