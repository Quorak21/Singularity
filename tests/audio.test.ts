import { describe, expect, it } from "vitest";
import { SFX, SFX_IDS, SFX_SETTINGS_KEY, SFX_VOICE_LIMIT } from "../src/data";
import { createAudioPlayer } from "../src/audio/player";
import { createSfxGate } from "../src/audio/mixer";
import {
  loadAudioSettings,
  memorySettingsStorage,
  saveAudioSettings,
} from "../src/audio/settings";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import { drainSfxCues } from "../src/engine/sfx";
import { spawnGemAbsorb, spawnNanorepairFx, spawnScrapAbsorb } from "../src/engine/fx";

describe("audio greybox", () => {
  it("reste no-op sans AudioContext", () => {
    const player = createAudioPlayer(memorySettingsStorage());
    expect(() => {
      player.unlock();
      player.playCues([{ id: "playerHurt", pitch: 1 }]);
      player.setPaused(true);
      player.setVolume(0.4);
      player.toggleMute();
    }).not.toThrow();
    expect(player.getSettings().muted).toBe(true);
  });

  it("persiste volume et mute sous singularity.settings, hors sauvegarde", () => {
    const storage = memorySettingsStorage({
      "singularity.save": "{\"schemaVersion\":1}",
    });
    saveAudioSettings({ masterVolume: 0.35, muted: true }, storage);
    expect(storage.getItem(SFX_SETTINGS_KEY)).toContain("0.35");
    expect(storage.getItem("singularity.save")).toBe("{\"schemaVersion\":1}");
    expect(loadAudioSettings(storage)).toEqual({ masterVolume: 0.35, muted: true });
  });

  it("applique cooldowns et plafond de voix", () => {
    const gate = createSfxGate();
    expect(gate.tryAcquire("dash", 0)).toBe(true);
    expect(gate.tryAcquire("dash", 10)).toBe(false);
    gate.release("dash");
    expect(gate.tryAcquire("dash", SFX.dash.cooldownMs)).toBe(true);
    gate.release("dash");

    let acquired = 0;
    for (let i = 0; i < SFX_VOICE_LIMIT + 3; i += 1) {
      if (gate.tryAcquire("enemyHit", 1000 + i * SFX.enemyHit.cooldownMs)) {
        acquired += 1;
      }
    }
    expect(acquired).toBe(SFX.enemyHit.maxVoices);
    expect(gate.activeVoices()).toBeLessThanOrEqual(SFX_VOICE_LIMIT);
  });

  it("émet des cues de hit joueur et de dash, sans son de ramassage", () => {
    const game = createGame({ seed: 901, autoSpawn: false });
    game.weapons = [];
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, { x: 0, y: 0 }, FIXED_DT);
    const cues = drainSfxCues(game);
    expect(cues.some((cue) => cue.id === "playerHurt")).toBe(true);

    const dashGame = createGame({ seed: 902, autoSpawn: false });
    dashGame.weapons = [];
    stepGame(dashGame, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(drainSfxCues(dashGame).some((cue) => cue.id === "dash")).toBe(true);

    expect(SFX_IDS).not.toContain("gemPickup");
    expect(SFX_IDS).not.toContain("scrapPickup");
    expect(SFX_IDS).not.toContain("nanorepair");
    const pickupGame = createGame({ seed: 903, autoSpawn: false });
    spawnGemAbsorb(pickupGame, 4, 2);
    spawnScrapAbsorb(pickupGame, 6, 1);
    spawnNanorepairFx(pickupGame, 15);
    expect(drainSfxCues(pickupGame)).toEqual([]);
  });
});
