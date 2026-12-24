import {
  CHASSIS,
  DEFAULT_CHASSIS_ID,
  ENEMIES,
  MAX_EQUIPPED_WEAPONS,
  weaponOverclockLevel,
} from "../data";
import type { GameState } from "../engine/types";
import type { SaveData } from "../save/schema";
import { clamp01, formatTime } from "./format";
import {
  chassisMasteryProgressRatio,
  formatChassisHpBonus,
  formatChassisMasteryLine,
  formatMasteryLine,
  formatOverclockLine,
  formatSharedBonuses,
  formatWeaponMasteryDamageBonus,
  formatWeaponOverclockDamageBonus,
  formatWeaponDisplayName,
  formatWeaponRunStats,
  gameOverChassisLines,
  gameOverMasteryLines,
  liveSharedBonuses,
  masteryProgressRatio,
  titleChassisRows,
  titleMasteryRows,
} from "./masteryView";

export interface UiHandlers {
  onStart: () => void;
  onReplay: () => void;
  onMenu: () => void;
  onChooseUpgrade: (upgradeId: string) => void;
  onResume: () => void;
  onResetSave: () => void;
  onDevSpawnEnemy?: (enemyId: string) => void;
  onDevWeaponsToCap?: () => void;
  onDevAddOverclock?: (levels: number) => void;
  onDevChassisToCap?: () => void;
}

export interface GameUi {
  showTitle: (save: SaveData) => void;
  showRun: () => void;
  updateHud: (state: GameState) => void;
  showLevelUp: (state: GameState) => void;
  hideLevelUp: () => void;
  showPause: (state: GameState) => void;
  hidePause: () => void;
  showGameOver: (state: GameState, save: SaveData) => void;
  setDevPanelOpen: (open: boolean) => void;
  isDevPanelOpen: () => boolean;
  getSelectedChassisId: () => string;
}

function setHidden(node: HTMLElement, hidden: boolean): void {
  node.classList.toggle("hidden", hidden);
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function masteryBar(ratio: number, overclock = false): HTMLElement {
  const bar = el("div", overclock ? "bar mastery overclock" : "bar mastery");
  const fill = el("span");
  fill.style.width = `${clamp01(ratio) * 100}%`;
  bar.append(fill);
  return bar;
}

export function createUi(host: HTMLElement, handlers: UiHandlers): GameUi {
  host.replaceChildren();

  const hud = el("div", "hud hidden");
  const hpBlock = el("div", "hud-block");
  const hpLabel = el("div", "hud-label", "PV");
  const hpValue = el("div", "", "100 / 100");
  const hpBar = el("div", "bar hp");
  const hpFill = el("span");
  const dashBar = el("div", "bar dash");
  const dashFill = el("span");
  dashBar.append(dashFill);
  hpBar.append(hpFill);
  hpBlock.append(hpLabel, hpValue, hpBar, dashBar);

  const xpBlock = el("div", "hud-block");
  const xpLabel = el("div", "hud-label", "XP");
  const xpValue = el("div", "", "Niv. 1");
  const xpBar = el("div", "bar xp");
  const xpFill = el("span");
  xpBar.append(xpFill);
  xpBlock.append(xpLabel, xpValue, xpBar);

  const weaponsBlock = el("div", "hud-block hud-weapons");
  const weaponsLabel = el("div", "hud-label", "Armes");
  const weaponsValue = el("div", "hud-weapons-value", "1/2 · Impulsion");
  weaponsBlock.append(weaponsLabel, weaponsValue);

  const meta = el("div", "hud-meta");
  const timer = el("div", "", "00:00");
  const kills = el("div", "", "Kills 0");
  meta.append(timer, kills);
  const invincibleBadge = el("div", "dev-badge hidden", "DEV · INVINCIBLE");
  hud.append(hpBlock, xpBlock, weaponsBlock, meta, invincibleBadge);

  const devPanel = el("div", "dev-panel hidden");
  if (import.meta.env.DEV) {
    const devTitle = el("div", "dev-panel-title", "DEV · SPAWN");
    const devList = el("div", "dev-panel-list");
    const masteryTitle = el("div", "dev-panel-title", "DEV · MAÎTRISE / OVERCLOCK");
    const masteryList = el("div", "dev-panel-list");
    for (const def of Object.values(ENEMIES)) {
      const button = el("button", "dev-spawn interactive", def.name);
      button.type = "button";
      button.addEventListener("click", () => handlers.onDevSpawnEnemy?.(def.id));
      devList.append(button);
    }
    const capBtn = el("button", "dev-spawn interactive", "Armes → Nv 100");
    capBtn.type = "button";
    capBtn.addEventListener("click", () => handlers.onDevWeaponsToCap?.());
    const oc1Btn = el("button", "dev-spawn interactive", "+1 Overclock");
    oc1Btn.type = "button";
    oc1Btn.addEventListener("click", () => handlers.onDevAddOverclock?.(1));
    const oc10Btn = el("button", "dev-spawn interactive", "+10 Overclock");
    oc10Btn.type = "button";
    oc10Btn.addEventListener("click", () => handlers.onDevAddOverclock?.(10));
    const exoCapBtn = el("button", "dev-spawn interactive", "Exo → Nv 100");
    exoCapBtn.type = "button";
    exoCapBtn.addEventListener("click", () => handlers.onDevChassisToCap?.());
    masteryList.append(capBtn, oc1Btn, oc10Btn, exoCapBtn);
    devPanel.append(devTitle, devList, masteryTitle, masteryList);
  }

  const title = el("div", "overlay interactive");
  const titlePanel = el("div", "panel panel-wide");
  titlePanel.append(
    el("h1", "", "Singularity"),
    el(
      "p",
      "",
      "Greybox Slice 0 — survivre dans l'usine morte. WASD / ZQSD / flèches. Shift-gauche : dash. Tab : pause et stats. Nanoréparation au sol.",
    ),
  );
  const titleStats = el("div", "stats-line");
  const titleChassis = el("div", "chassis-select");
  const titleMastery = el("div", "mastery-list");
  const titleBonuses = el("div", "bonus-line");
  const startBtn = el("button", "primary interactive", "Lancer la run");
  startBtn.type = "button";
  startBtn.addEventListener("click", handlers.onStart);
  const resetBtn = el("button", "reset-save interactive", "Réinitialiser la sauvegarde");
  resetBtn.type = "button";
  let resetArmed = false;
  const disarmReset = (): void => {
    resetArmed = false;
    resetBtn.textContent = "Réinitialiser la sauvegarde";
    resetBtn.classList.remove("armed");
  };
  resetBtn.addEventListener("click", () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = "Confirmer la remise à zéro ?";
      resetBtn.classList.add("armed");
      return;
    }
    disarmReset();
    handlers.onResetSave();
  });
  startBtn.addEventListener("click", disarmReset);
  titlePanel.append(titleStats, titleChassis, titleBonuses, titleMastery, startBtn, resetBtn);
  title.append(titlePanel);

  const levelUp = el("div", "overlay interactive hidden");
  const levelPanel = el("div", "panel");
  const levelTitle = el("h2", "", "Niveau supérieur");
  const upgradeGrid = el("div", "upgrade-grid");
  levelPanel.append(levelTitle, upgradeGrid);
  levelUp.append(levelPanel);

  const pause = el("div", "overlay interactive hidden");
  const pausePanel = el("div", "panel panel-wide");
  const pauseTitle = el("h2", "", "Pause");
  const pauseHint = el("p", "", "Tab ou Reprendre pour continuer. Stats live de l'exo-squelette et des armes.");
  const pauseBody = el("div", "pause-body");
  const resumeBtn = el("button", "primary interactive", "Reprendre");
  resumeBtn.type = "button";
  resumeBtn.addEventListener("click", handlers.onResume);
  pausePanel.append(pauseTitle, pauseHint, pauseBody, resumeBtn);
  pause.append(pausePanel);

  const gameOver = el("div", "overlay interactive hidden");
  const overPanel = el("div", "panel panel-wide");
  overPanel.append(el("h2", "", "Exo-squelette hors service"));
  const overStats = el("div", "stats-line");
  const overMastery = el("div", "mastery-list");
  const overPersist = el("p", "", "");
  const replayBtn = el("button", "primary interactive", "Rejouer");
  replayBtn.type = "button";
  replayBtn.addEventListener("click", handlers.onReplay);
  const menuBtn = el("button", "primary interactive", "Menu");
  menuBtn.type = "button";
  menuBtn.style.marginLeft = "10px";
  menuBtn.addEventListener("click", handlers.onMenu);
  overPanel.append(overStats, overMastery, overPersist, replayBtn, menuBtn);
  gameOver.append(overPanel);

  host.append(hud, title, levelUp, pause, gameOver);
  if (import.meta.env.DEV) {
    host.append(devPanel);
  }

  let lastHudKey = "";
  let selectedChassisId = DEFAULT_CHASSIS_ID;

  const hideRunOverlays = (): void => {
    setHidden(levelUp, true);
    setHidden(pause, true);
    setHidden(gameOver, true);
  };

  const showTitle = (save: SaveData): void => {
      disarmReset();
      if (!CHASSIS[selectedChassisId]) {
        selectedChassisId = DEFAULT_CHASSIS_ID;
      }
      setHidden(title, false);
      setHidden(hud, true);
      hideRunOverlays();
      setHidden(devPanel, true);
      setHidden(invincibleBadge, true);
      titleStats.replaceChildren(
        el("div", "", `Runs ${save.stats.runs}`),
        el("div", "", `Kills ${save.stats.kills}`),
        el("div", "", `Meilleur ${formatTime(save.stats.bestTimeMs)}`),
      );
      titleChassis.replaceChildren(el("div", "hud-label", "Exo-squelette"));
      const chassisGrid = el("div", "chassis-grid");
      for (const row of titleChassisRows(save.chassis)) {
        const card = el("button", "chassis-card interactive");
        card.type = "button";
        if (row.id === selectedChassisId) {
          card.classList.add("selected");
        }
        card.append(
          el("strong", "", row.name),
          el("span", "", `Arme de départ · ${row.weapon}`),
          el("span", "", row.stats),
          el("span", "", row.line),
          el("span", "", row.bonus),
        );
        card.append(masteryBar(row.ratio));
        card.addEventListener("click", () => {
          selectedChassisId = row.id;
          showTitle(save);
        });
        chassisGrid.append(card);
      }
      titleChassis.append(chassisGrid);
      titleMastery.replaceChildren();
      for (const row of titleMasteryRows(save.weapons)) {
        const block = el("div", "mastery-row");
        block.append(
          el("div", "mastery-name", row.name),
          el("div", "mastery-line", row.line),
          el("div", "mastery-line", row.bonus),
        );
        if (row.overclockBonus) {
          block.append(el("div", "mastery-line", row.overclockBonus));
        }
        if (row.overclockLine) {
          block.append(el("div", "mastery-line", row.overclockLine));
        }
        block.append(masteryBar(row.ratio, row.overclock));
        titleMastery.append(block);
      }
      const bonusLines = formatSharedBonuses(
        liveSharedBonuses({ weaponMastery: save.weapons, chassisMastery: save.chassis }),
      );
      titleBonuses.textContent =
        bonusLines.length > 0 ? `Bonus partagés · ${bonusLines.join(" · ")}` : "Bonus partagés · aucun palier actif";
  };

  return {
    showTitle,
    showRun(): void {
      disarmReset();
      lastHudKey = "";
      setHidden(title, true);
      setHidden(hud, false);
      hideRunOverlays();
    },
    updateHud(state: GameState): void {
      const hpText = `${Math.ceil(state.player.hp)} / ${Math.ceil(state.player.maxHp)}`;
      const xpText = `Niv. ${state.level}  ${state.xp} / ${state.xpToNext}`;
      const timerText = formatTime(state.timeMs);
      const killsText = `Kills ${state.kills}`;
      const weaponNames = state.weapons
        .map((weapon) => formatWeaponDisplayName(weapon.name, state.weaponMastery[weapon.id]))
        .join(" · ");
      const weaponsText = `${state.weapons.length}/${MAX_EQUIPPED_WEAPONS} · ${weaponNames}`;
      const dashMax = Math.max(1, state.player.dashCooldownMaxMs);
      const dashReady = !state.player.dashing && state.player.dashCooldownMs <= 0;
      const dashCharge = dashReady ? 1 : 1 - clamp01(state.player.dashCooldownMs / dashMax);
      const hudKey = [
        hpText,
        xpText,
        timerText,
        killsText,
        weaponsText,
        dashCharge.toFixed(3),
        dashReady ? "1" : "0",
        state.player.dashing ? "1" : "0",
        state.invincible ? "1" : "0",
      ].join("|");
      if (hudKey === lastHudKey) {
        return;
      }
      lastHudKey = hudKey;

      hpValue.textContent = hpText;
      hpFill.style.width = `${clamp01(state.player.hp / state.player.maxHp) * 100}%`;
      xpValue.textContent = xpText;
      xpFill.style.width = `${clamp01(state.xp / state.xpToNext) * 100}%`;
      timer.textContent = timerText;
      kills.textContent = killsText;
      weaponsValue.textContent = weaponsText;
      dashFill.style.width = `${dashCharge * 100}%`;
      dashBar.classList.toggle("ready", dashReady);
      dashBar.classList.toggle("active", state.player.dashing);
      setHidden(invincibleBadge, !import.meta.env.DEV || !state.invincible);
    },
    showLevelUp(state: GameState): void {
      setHidden(pause, true);
      setHidden(levelUp, false);
      levelTitle.textContent = `Niveau ${state.level}`;
      upgradeGrid.replaceChildren();
      state.pendingUpgrades.forEach((upgrade, index) => {
        const rarityClass = upgrade.rarity === "none" ? "weapon" : `rarity-${upgrade.rarity}`;
        const card = el("button", `upgrade-card ${rarityClass} interactive`);
        card.type = "button";
        card.append(el("b", "upgrade-index", `${index + 1}`));
        if (upgrade.kind === "weapon") {
          card.append(
            el("b", "upgrade-badge", "NOUVELLE ARME"),
            el("strong", "", upgrade.name),
            el("span", "", upgrade.description),
          );
        } else {
          card.append(
            el("strong", "", upgrade.name),
            el("span", "", upgrade.description),
          );
        }
        card.addEventListener("click", () => handlers.onChooseUpgrade(upgrade.id));
        upgradeGrid.append(card);
      });
    },
    hideLevelUp(): void {
      setHidden(levelUp, true);
    },
    showPause(state: GameState): void {
      setHidden(levelUp, true);
      setHidden(pause, false);
      pauseBody.replaceChildren();

      const chassis = el("div", "pause-section");
      const chassisDef = CHASSIS[state.chassisId];
      const chassisProgress = state.chassisMastery[state.chassisId];
      chassis.append(el("div", "hud-label", chassisDef ? `Exo-squelette · ${chassisDef.name}` : "Exo-squelette"));
      chassis.append(
        el("div", "pause-stat", `PV ${Math.ceil(state.player.hp)} / ${Math.ceil(state.player.maxHp)}`),
        el("div", "pause-stat", `Vitesse ${formatHudNumber(state.player.moveSpeed)}`),
        el("div", "pause-stat", `Réduction ${formatHudNumber(state.player.damageReduction * 100)} %`),
        el("div", "pause-stat", `Dash ${(state.player.dashCooldownMaxMs / 1000).toFixed(2)} s`),
        el("div", "pause-stat", `Rayon de ramassage ${formatHudNumber(state.player.pickupRadius)} px`),
      );
      if (chassisProgress) {
        chassis.append(el("div", "mastery-line", formatChassisMasteryLine(chassisProgress)));
        chassis.append(el("div", "mastery-line", formatChassisHpBonus(chassisProgress.level)));
        chassis.append(masteryBar(chassisMasteryProgressRatio(chassisProgress)));
      } else {
        chassis.append(
          el("div", "mastery-line", formatChassisHpBonus(1)),
        );
      }
      const bonusLines = formatSharedBonuses(liveSharedBonuses(state));
      chassis.append(
        el(
          "div",
          "pause-stat",
          bonusLines.length > 0 ? `Bonus partagés · ${bonusLines.join(" · ")}` : "Bonus partagés · aucun palier actif",
        ),
      );
      pauseBody.append(chassis);

      for (const weapon of state.weapons) {
        const progress = state.weaponMastery[weapon.id];
        const block = el("div", "pause-section");
        block.append(
          el("div", "hud-label", formatWeaponDisplayName(weapon.name, state.weaponMastery[weapon.id])),
        );
        block.append(el("div", "pause-stat", formatWeaponRunStats(weapon)));
        if (progress) {
          block.append(el("div", "mastery-line", formatMasteryLine(progress)));
          block.append(el("div", "mastery-line", formatWeaponMasteryDamageBonus(progress.level)));
          const overclockLine = formatOverclockLine(progress);
          if (overclockLine) {
            block.append(
              el("div", "mastery-line", formatWeaponOverclockDamageBonus(weaponOverclockLevel(progress))),
            );
            block.append(el("div", "mastery-line", overclockLine));
          }
          block.append(masteryBar(masteryProgressRatio(progress), overclockLine !== null));
        }
        pauseBody.append(block);
      }
    },
    hidePause(): void {
      setHidden(pause, true);
    },
    showGameOver(state: GameState, save: SaveData): void {
      setHidden(levelUp, true);
      setHidden(pause, true);
      setHidden(devPanel, true);
      setHidden(gameOver, false);
      overStats.replaceChildren(
        el("div", "", `Temps ${formatTime(state.timeMs)}`),
        el("div", "", `Kills ${state.kills}`),
        el("div", "", `Niveau ${state.level}`),
      );
      overMastery.replaceChildren();
      for (const line of gameOverChassisLines(state)) {
        overMastery.append(el("div", "mastery-line", line));
      }
      for (const line of gameOverMasteryLines(state)) {
        overMastery.append(el("div", "mastery-line", line));
      }
      overPersist.textContent = `Compte — Runs ${save.stats.runs} · Kills ${save.stats.kills} · Meilleur ${formatTime(save.stats.bestTimeMs)}`;
    },
    setDevPanelOpen(open: boolean): void {
      if (!import.meta.env.DEV) {
        setHidden(devPanel, true);
        return;
      }
      setHidden(devPanel, !open);
    },
    isDevPanelOpen(): boolean {
      return import.meta.env.DEV && !devPanel.classList.contains("hidden");
    },
    getSelectedChassisId(): string {
      return CHASSIS[selectedChassisId] ? selectedChassisId : DEFAULT_CHASSIS_ID;
    },
  };
}

function formatHudNumber(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}
