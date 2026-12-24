import "./style.css";
import { DEFAULT_WEAPON_ID, WEAPON_SELECT_ORDER } from "./data";
import {
  applyUpgrade,
  createGame,
  createGameLoop,
  createKeyboardController,
  stepGame,
} from "./engine";
import type { GameState } from "./engine/types";
import { createRenderer } from "./render/renderer";
import { applyRunResult, loadSave, writeSave } from "./save";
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
  let lastWeaponId: string = DEFAULT_WEAPON_ID;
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
    writeSave(save);
  };

  const startRun = (weaponId: string): void => {
    recordedGameOver = false;
    shownGameOver = false;
    shownLevelUpKey = "";
    lastWeaponId = weaponId;
    game = createGame({ seed: Date.now() >>> 0, autoSpawn: true, weaponId });
    const ui = requireUi();
    ui.showRun();
    ui.updateHud(game);
  };

  const openWeaponSelect = (): void => {
    game = null;
    shownGameOver = false;
    shownLevelUpKey = "";
    requireUi().showWeaponSelect();
  };

  uiBox.current = createUi(mountUi, {
    onStart: openWeaponSelect,
    onReplay: () => {
      startRun(lastWeaponId);
    },
    onChangeWeapon: openWeaponSelect,
    onMenu: () => {
      game = null;
      shownGameOver = false;
      shownLevelUpKey = "";
      requireUi().showTitle(save);
    },
    onChooseWeapon: (weaponId: string) => {
      startRun(weaponId);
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
      const ui = requireUi();

      if (ui.isWeaponSelectOpen()) {
        const choice = keyboard.consumeChoice();
        if (choice !== null) {
          const weaponId = WEAPON_SELECT_ORDER[choice];
          if (weaponId) {
            startRun(weaponId);
          }
        }
        return;
      }

      if (!game) {
        keyboard.consumeChoice();
        return;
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

  loop.start();
}

void boot();
