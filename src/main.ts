import "./style.css";
import {
  addDevCredits,
  addDevScraps,
  applyUpgrade,
  createGame,
  createGameLoop,
  createKeyboardController,
  isRunEnded,
  jumpRunTimeToMiniBossNear,
  jumpRunTimeToNearEnd,
  skipRunTime,
  spawnMiniBossNearPlayer,
  spawnBigBossNearPlayer,
  spawnPerkNearPlayer,
  forceJackpotNearPlayer,
  spawnJokerNearPlayer,
  cycleForcedJokerOutcome,
  stepGame,
  togglePause,
  drainSfxCues,
} from "./engine";
import type { GameState } from "./engine/types";
import { cameraShakeOffset } from "./engine/fx";
import { medocVisualFade } from "./engine/joker";
import { MEDOC_SATURATE, medocHueDegrees, medocSwayOffset } from "./data";
import { createAudioPlayer } from "./audio";
import { createRenderer } from "./render/renderer";
import {
  applyRunCredits,
  applyRunMastery,
  applyRunResult,
  applyVictoryTierUnlock,
  loadSave,
  resetSave,
  setSelectedTier,
  writeSave,
} from "./save";
import type { SaveData } from "./save/schema";
import { createUi } from "./ui";
import type { GameUi } from "./ui";

const gameMount = document.querySelector<HTMLElement>("#game-mount");
const uiMount = document.querySelector<HTMLElement>("#ui-mount");
const screenHost = document.querySelector<HTMLElement>("#app"); // pragma: allowlist secret

if (!gameMount || !uiMount || !screenHost) {
  throw new Error("Missing game mount, UI mount or screen container");
}

const mountGame = gameMount;
const mountUi = uiMount;
const mountApp = screenHost;

function applyScreenShake(state: GameState | null): void {
  const frozen =
    !state ||
    state.status === "paused" ||
    state.status === "levelup" ||
    state.status === "gameover" ||
    state.status === "victory";
  const offset = frozen || !state ? { x: 0, y: 0 } : cameraShakeOffset(state);
  const fade = frozen || !state ? 0 : medocVisualFade(state);
  const sway = fade > 0 && state ? medocSwayOffset(state.timeMs, fade) : { x: 0, y: 0 };
  const x = offset.x + sway.x;
  const y = offset.y + sway.y;
  mountApp.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  if (!state || fade <= 0) {
    mountGame.style.filter = "";
    return;
  }
  const hue = medocHueDegrees(state.timeMs, fade);
  mountGame.style.filter = `hue-rotate(${hue.toFixed(2)}deg) saturate(${(1 - (1 - MEDOC_SATURATE) * fade).toFixed(3)})`;
}

async function boot(): Promise<void> {
  let save: SaveData = loadSave();
  let game: GameState | null = null;
  let recordedRunEnd = false;
  let shownLevelUpKey = "";
  let shownRunEnd = false;
  let shownPause = false;
  let tier2JustUnlocked = false;
  const uiBox: { current: GameUi | undefined } = { current: undefined };

  const renderer = await createRenderer(mountGame);
  const keyboard = createKeyboardController();
  const audio = createAudioPlayer();

  const unlockAudio = (): void => {
    audio.unlock();
  };
  window.addEventListener("pointerdown", unlockAudio);
  window.addEventListener("keydown", unlockAudio);

  const requireUi = (): GameUi => {
    const current = uiBox.current;
    if (!current) {
      throw new Error("UI is not ready");
    }
    return current;
  };

  const persistRun = (state: GameState): void => {
    if (recordedRunEnd) {
      return;
    }
    recordedRunEnd = true;
    save = applyRunResult(save, { kills: state.kills, timeMs: state.timeMs });
    save = applyRunMastery(save, state.weaponMastery, state.chassisMastery);
    save = applyRunCredits(save, {
      credits: state.credits,
      tier: state.tier,
      miniBossFirstKill: state.runBossFirstKillClaimed.miniBoss,
      bigBossFirstKill: state.runBossFirstKillClaimed.bigBoss,
    });
    if (state.status === "victory") {
      const unlocked = applyVictoryTierUnlock(save, state.tier);
      save = unlocked.save;
      tier2JustUnlocked = unlocked.justUnlockedTier2;
    }
    try {
      writeSave(save);
    } catch {
      // Quota, mode privé, ou stockage indisponible : la run reste jouable.
    }
  };

  const startRun = (): void => {
    recordedRunEnd = false;
    shownRunEnd = false;
    shownLevelUpKey = "";
    shownPause = false;
    tier2JustUnlocked = false;
    game = createGame({
      seed: Date.now() >>> 0,
      autoSpawn: true,
      chassisId: requireUi().getSelectedChassisId(),
      weaponMastery: save.weapons,
      chassisMastery: save.chassis,
      tier: save.account.selectedTier,
      highestUnlockedTier: save.account.highestUnlockedTier,
      bossFirstKillCredits: save.account.bossFirstKillCredits,
    });
    const ui = requireUi();
    ui.showRun();
    ui.updateHud(game);
  };

  const resumeRun = (): void => {
    if (!game || game.status !== "paused") {
      return;
    }
    togglePause(game);
    keyboard.resetPendingDash();
    shownPause = false;
    requireUi().hidePause();
  };

  uiBox.current = createUi(mountUi, {
    onStart: startRun,
    onReplay: startRun,
    onMenu: () => {
      game = null;
      shownRunEnd = false;
      shownLevelUpKey = "";
      shownPause = false;
      tier2JustUnlocked = false;
      requireUi().showTitle(save);
    },
    onSelectTier: (tier: number) => {
      save = setSelectedTier(save, tier);
      try {
        writeSave(save);
      } catch {
        // Quota, mode privé, ou stockage indisponible : le choix reste local.
      }
      requireUi().refreshMenu(save);
    },
    onResume: resumeRun,
    onResetSave: () => {
      save = resetSave();
      requireUi().refreshMenu(save);
    },
    onDevSpawnMiniBoss: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnMiniBossNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevSpawnBigBoss: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnBigBossNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevJumpMiniBossNear: () => {
      if (!game || !jumpRunTimeToMiniBossNear(game)) {
        return;
      }
      requireUi().updateHud(game);
    },
    onDevSkipRunTime: () => {
      if (!game || !skipRunTime(game)) {
        return;
      }
      const ui = requireUi();
      ui.updateHud(game);
      if (isRunEnded(game.status)) {
        ui.setDevPanelOpen(false);
      }
    },
    onDevJumpNearEnd: () => {
      if (!game || !jumpRunTimeToNearEnd(game)) {
        return;
      }
      requireUi().updateHud(game);
    },
    onDevSpawnPerk: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnPerkNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevForceJackpot: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      forceJackpotNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevSpawnJoker: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnJokerNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevCycleJoker: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      cycleForcedJokerOutcome(game);
      requireUi().updateHud(game);
    },
    getAudioSettings: () => audio.getSettings(),
    onAudioVolume: (volume: number) => {
      audio.setVolume(volume);
    },
    onAudioMuteToggle: () => {
      audio.toggleMute();
    },
    onDevAddScraps: () => {
      if (!game || !addDevScraps(game)) {
        return;
      }
      const ui = requireUi();
      ui.updateHud(game);
      if (game.status === "paused") {
        ui.showPause(game);
      }
    },
    onDevAddCredits: () => {
      if (!game || !addDevCredits(game)) {
        return;
      }
      const ui = requireUi();
      ui.updateHud(game);
      if (game.status === "paused") {
        ui.showPause(game);
      }
    },
    onChooseUpgrade: (upgradeId: string) => {
      if (!game) {
        return;
      }
      const ui = requireUi();
      applyUpgrade(game, upgradeId);
      shownLevelUpKey = "";
      if (game.status === "levelup") {
        ui.showLevelUp(game);
        shownLevelUpKey = game.pendingUpgrades.map((upgrade) => upgrade.id).join(",");
      } else {
        ui.hideLevelUp();
      }
      ui.updateHud(game);
    },
  });

  requireUi().showTitle(save);
  renderer.draw(null);

  const loop = createGameLoop(
    (dt) => {
      const dashPressed = keyboard.consumeDash();
      const interactPressed = keyboard.consumeInteract();
      const pausePressed = keyboard.consumePause();

      const ui = requireUi();
      const escapePressed = keyboard.consumeEscape();

      keyboard.setRunActive(game !== null && !isRunEnded(game.status));

      if (!game) {
        if (escapePressed && ui.isNotesOpen()) {
          ui.closeNotes();
        } else if (escapePressed && ui.isMetaOpen()) {
          ui.showTitle(save);
        }
        return;
      }

      if (pausePressed && togglePause(game)) {
        keyboard.resetPendingDash();
        keyboard.resetPendingInteract();
      }

      let choseUpgrade = false;
      if (game.status === "levelup") {
        const choice = keyboard.consumeChoice();
        if (choice !== null) {
          const upgrade = game.pendingUpgrades[choice];
          if (upgrade) {
            applyUpgrade(game, upgrade.id);
            shownLevelUpKey = "";
            choseUpgrade = true;
          }
        }
      } else {
        keyboard.consumeChoice();
      }

      if (choseUpgrade) {
        keyboard.resetPendingDash();
        keyboard.resetPendingInteract();
      } else if (game.status === "playing") {
        const move = keyboard.getMove();
        stepGame(game, { x: move.x, y: move.y, dash: dashPressed, interact: interactPressed }, dt);
      } else {
        keyboard.resetPendingInteract();
        stepGame(game, { x: 0, y: 0, dash: false, interact: false }, dt);
      }

      if (game.status === "levelup") {
        keyboard.resetPendingInteract();
        const key = game.pendingUpgrades.map((upgrade) => upgrade.id).join(",");
        if (key !== shownLevelUpKey) {
          ui.showLevelUp(game);
          shownLevelUpKey = key;
        }
      } else {
        shownLevelUpKey = "";
        ui.hideLevelUp();
      }

      if (game.status === "paused") {
        if (!shownPause) {
          ui.showPause(game);
          shownPause = true;
        }
      } else if (shownPause) {
        ui.hidePause();
        shownPause = false;
      }

      if (isRunEnded(game.status)) {
        keyboard.resetPendingInteract();
        persistRun(game);
        if (!shownRunEnd) {
          if (game.status === "victory") {
            ui.showVictory(game, save, tier2JustUnlocked);
          } else {
            ui.showGameOver(game, save);
          }
          shownRunEnd = true;
        }
      }

      ui.updateHud(game);
      audio.playCues(drainSfxCues(game));
      audio.setPaused(game.status === "paused" || game.status === "levelup");
    },
    () => {
      renderer.draw(game);
      applyScreenShake(game);
    },
  );

  window.addEventListener("resize", () => {
    renderer.resize();
  });

  window.addEventListener("keydown", (event) => {
    if (event.code === "KeyM" && !event.repeat) {
      audio.toggleMute();
      requireUi().refreshAudioSettings();
    }
  });

  if (import.meta.env.DEV) {
    window.addEventListener("keydown", (event) => {
      if (event.code === "F1") {
        event.preventDefault();
        if (!game || event.repeat) {
          return;
        }
        game.invincible = !game.invincible;
        requireUi().updateHud(game);
        return;
      }
      if (event.code === "F2") {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        const ui = requireUi();
        if (game && isRunEnded(game.status)) {
          ui.setDevPanelOpen(false);
          return;
        }
        ui.setDevPanelOpen(!ui.isDevPanelOpen());
      }
    });
  }

  loop.start();
}

void boot();
