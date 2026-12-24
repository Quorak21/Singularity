import "./style.css";
import {
  addOverclockLevelsToWeapons,
  applyUpgrade,
  createGame,
  createGameLoop,
  createKeyboardController,
  refreshLiveMasteryBonuses,
  spawnEnemyNearPlayer,
  stepGame,
  togglePause,
  weaponsAtMasteryCap,
} from "./engine";
import type { GameState } from "./engine/types";
import { createRenderer } from "./render/renderer";
import { applyRunMastery, applyRunResult, loadSave, resetSave, writeSave } from "./save";
import type { SaveData } from "./save/schema";
import { createUi } from "./ui";
import type { GameUi } from "./ui";

const gameMount = document.querySelector<HTMLElement>("#game-mount");
const uiMount = document.querySelector<HTMLElement>("#ui-mount");

if (!gameMount || !uiMount) {
  throw new Error("Missing #game-mount or #ui-mount");
}

const mountGame = gameMount;
const mountUi = uiMount;

async function boot(): Promise<void> {
  let save: SaveData = loadSave();
  let game: GameState | null = null;
  let recordedGameOver = false;
  let shownLevelUpKey = "";
  let shownGameOver = false;
  let shownPause = false;
  const uiBox: { current: GameUi | undefined } = { current: undefined };

  const renderer = await createRenderer(mountGame);
  const keyboard = createKeyboardController();

  const requireUi = (): GameUi => {
    const current = uiBox.current;
    if (!current) {
      throw new Error("UI is not ready");
    }
    return current;
  };

  const persistRun = (state: GameState): void => {
    if (recordedGameOver) {
      return;
    }
    recordedGameOver = true;
    save = applyRunResult(save, { kills: state.kills, timeMs: state.timeMs });
    save = applyRunMastery(save, state.weaponMastery);
    writeSave(save);
  };

  const startRun = (): void => {
    recordedGameOver = false;
    shownGameOver = false;
    shownLevelUpKey = "";
    shownPause = false;
    game = createGame({
      seed: Date.now() >>> 0,
      autoSpawn: true,
      weaponMastery: save.weapons,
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
    if (game?.status === "gameover") {
      return;
    }
    const source = game ? game.weaponMastery : save.weapons;
    const next = mutate(source);
    save = applyRunMastery(save, next);
    try {
      writeSave(save);
    } catch {
      // Quota, mode privé, ou stockage indisponible : le cheat reste local.
    }
    const ui = requireUi();
    if (!game) {
      ui.showTitle(save);
      return;
    }
    refreshLiveMasteryBonuses(game, next);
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
      shownGameOver = false;
      shownLevelUpKey = "";
      shownPause = false;
      requireUi().showTitle(save);
    },
    onResume: resumeRun,
    onResetSave: () => {
      save = resetSave();
      requireUi().showTitle(save);
    },
    onDevSpawnEnemy: (enemyId: string) => {
      if (!game || game.status !== "playing") {
        return;
      }
      spawnEnemyNearPlayer(game, enemyId);
    },
    onDevWeaponsToCap: () => {
      applyDevMasteryCheat(weaponsAtMasteryCap);
    },
    onDevAddOverclock: (levels: number) => {
      applyDevMasteryCheat((weapons) => addOverclockLevelsToWeapons(weapons, levels));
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
      const pausePressed = keyboard.consumePause();

      if (!game) {
        return;
      }

      const ui = requireUi();

      if (pausePressed && togglePause(game)) {
        keyboard.resetPendingDash();
      }

      if (game.status === "levelup") {
        const choice = keyboard.consumeChoice();
        if (choice !== null) {
          const upgrade = game.pendingUpgrades[choice];
          if (upgrade) {
            applyUpgrade(game, upgrade.id);
            shownLevelUpKey = "";
          }
        }
      } else {
        keyboard.consumeChoice();
      }

      if (game.status === "playing") {
        const move = keyboard.getMove();
        stepGame(game, { x: move.x, y: move.y, dash: dashPressed }, dt);
      } else {
        stepGame(game, { x: 0, y: 0, dash: false }, dt);
      }

      if (game.status === "levelup") {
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
        ui.showPause(game);
        shownPause = true;
      } else if (shownPause) {
        ui.hidePause();
        shownPause = false;
      }

      if (game.status === "gameover") {
        persistRun(game);
        if (!shownGameOver) {
          ui.showGameOver(game, save);
          shownGameOver = true;
        }
      }

      ui.updateHud(game);
    },
    () => {
      renderer.draw(game);
    },
  );

  window.addEventListener("resize", () => {
    renderer.resize();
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
        if (game?.status === "gameover") {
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
