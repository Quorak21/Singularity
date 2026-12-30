import "./style.css";
import {
  addDevScraps,
  addOverclockLevelsToWeapons,
  applyUpgrade,
  chassisAtMasteryCap,
  createGame,
  createGameLoop,
  createKeyboardController,
  isRunEnded,
  jumpRunTimeToMiniBossNear,
  jumpRunTimeToNearEnd,
  refreshLiveMasteryBonuses,
  skipRunTime,
  snapshotMasteryBaseline,
  spawnEliteNearPlayer,
  spawnEnemyNearPlayer,
  spawnMiniBossNearPlayer,
  spawnBigBossNearPlayer,
  spawnFormationById,
  spawnRadioTowerNearPlayer,
  completeRadioTowerCharge,
  startDynamicEvent,
  stepGame,
  togglePause,
  weaponsAtMasteryCap,
  drainSfxCues,
} from "./engine";
import type { GameState } from "./engine/types";
import { cameraShakeOffset } from "./engine/fx";
import { createAudioPlayer } from "./audio";
import { createRenderer } from "./render/renderer";
import {
  applyRunMastery,
  applyRunResult,
  applyVictoryTierUnlock,
  loadSave,
  resetSave,
  setSelectedTier,
  unlockDifficultyTier,
  writeSave,
} from "./save";
import { MAX_DIFFICULTY_TIER } from "./data";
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
  const x = offset.x === 0 ? 0 : offset.x;
  const y = offset.y === 0 ? 0 : offset.y;
  mountApp.style.transform = `translate3d(${x}px, ${y}px, 0)`;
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

  const applyDevMasteryCheat = (
    mutate: (weapons: SaveData["weapons"]) => SaveData["weapons"],
  ): void => {
    if (game && isRunEnded(game.status)) {
      return;
    }
    const source = game ? game.weaponMastery : save.weapons;
    const next = mutate(source);
    save = applyRunMastery(save, next, game ? game.chassisMastery : save.chassis);
    try {
      writeSave(save);
    } catch {
      // Quota, mode privé, ou stockage indisponible : le cheat reste local.
    }
    const ui = requireUi();
    if (!game) {
      ui.refreshMenu(save);
      return;
    }
    refreshLiveMasteryBonuses(game, next, game.chassisMastery);
    snapshotMasteryBaseline(game);
    ui.updateHud(game);
    if (game.status === "paused") {
      ui.showPause(game);
    }
  };

  const applyDevChassisCheat = (): void => {
    if (game && isRunEnded(game.status)) {
      return;
    }
    const source = game ? game.chassisMastery : save.chassis;
    const next = chassisAtMasteryCap(source);
    save = applyRunMastery(save, game ? game.weaponMastery : save.weapons, next);
    try {
      writeSave(save);
    } catch {
      // Quota, mode privé, ou stockage indisponible : le cheat reste local.
    }
    const ui = requireUi();
    if (!game) {
      ui.refreshMenu(save);
      return;
    }
    refreshLiveMasteryBonuses(game, game.weaponMastery, next);
    snapshotMasteryBaseline(game);
    ui.updateHud(game);
    if (game.status === "paused") {
      ui.showPause(game);
    }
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
    onDevSpawnEnemy: (enemyId: string) => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnEnemyNearPlayer(game, enemyId);
    },
    onDevSpawnElite: (enemyId: string) => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnEliteNearPlayer(game, enemyId);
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
    onDevWeaponsToCap: () => {
      applyDevMasteryCheat(weaponsAtMasteryCap);
    },
    onDevAddOverclock: (levels: number) => {
      applyDevMasteryCheat((weapons) => addOverclockLevelsToWeapons(weapons, levels));
    },
    onDevChassisToCap: applyDevChassisCheat,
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
    onDevSpawnFormation: (formationId: string) => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnFormationById(game, formationId);
    },
    onDevUnlockTier2: () => {
      save = unlockDifficultyTier(save, MAX_DIFFICULTY_TIER);
      try {
        writeSave(save);
      } catch {
        // Quota, mode privé, ou stockage indisponible : le cheat reste local.
      }
      if (game) {
        game.highestUnlockedTier = save.account.highestUnlockedTier;
      }
      const ui = requireUi();
      if (!game) {
        ui.refreshMenu(save);
        return;
      }
      ui.updateHud(game);
    },
    onDevStartLightningStorm: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      startDynamicEvent(game, "lightningStorm");
      requireUi().updateHud(game);
    },
    onDevStartEnergyOutage: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      startDynamicEvent(game, "energyOutage");
      requireUi().updateHud(game);
    },
    onDevStartGravityShift: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      startDynamicEvent(game, "gravityShift");
      requireUi().updateHud(game);
    },
    onDevSpawnRadioTower: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnRadioTowerNearPlayer(game);
      requireUi().updateHud(game);
    },
    onDevChargeRadioTower: () => {
      if (!game || game.status !== "playing") {
        return;
      }
      completeRadioTowerCharge(game);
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
      audio.setPaused(game.status === "paused" || game.status === "levelup");
      audio.playCues(drainSfxCues(game));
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
