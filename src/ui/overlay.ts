import {
  CHASSIS,
  DEFAULT_CHASSIS_ID,
  ENEMIES,
  MAX_EQUIPPED_WEAPONS,
  weaponOverclockLevel,
} from "../data";
import type { GameState } from "../engine/types";
import type { SaveData } from "../save/schema";
import { clamp01, formatRunXpHud, formatTime, formatUiNumber } from "./format";
import {
  chassisMasteryProgressRatio,
  formatChassisHpBonus,
  formatChassisMasteryLine,
  formatHpRegen,
  formatMasteryLine,
  formatNanorepairHeal,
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
  metaChassisRows,
  metaWeaponRows,
  titleChassisRows,
} from "./masteryView";
import type { MilestoneBreakdownRow } from "./masteryView";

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
  showMeta: (save: SaveData) => void;
  refreshMenu: (save: SaveData) => void;
  isMetaOpen: () => boolean;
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

type MetaTab = "weapons" | "chassis" | "bonuses";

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

function milestoneList(rows: Array<MilestoneBreakdownRow>): HTMLElement {
  const list = el("div", "milestone-list");
  for (const row of rows) {
    const item = el(
      "div",
      row.unlocked ? "milestone-row unlocked" : "milestone-row upcoming",
      `Nv ${row.level} · ${row.label} · ${row.unlocked ? "débloqué" : "à venir"}`,
    );
    list.append(item);
  }
  return list;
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

  const metaHud = el("div", "hud-meta");
  const timer = el("div", "", "00:00");
  const kills = el("div", "", "Kills 0");
  metaHud.append(timer, kills);
  const invincibleBadge = el("div", "dev-badge hidden", "DEV · INVINCIBLE");
  hud.append(hpBlock, xpBlock, weaponsBlock, metaHud, invincibleBadge);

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
    el("p", "title-subtitle", "Greybox Slice 0 — survivre dans l'usine morte."),
  );
  const titleChassis = el("div", "chassis-select");
  const titleActions = el("div", "title-actions");
  const startBtn = el("button", "primary interactive", "Jouer");
  startBtn.type = "button";
  startBtn.addEventListener("click", handlers.onStart);
  const metaBtn = el("button", "secondary interactive", "Hangar");
  metaBtn.type = "button";
  titleActions.append(startBtn, metaBtn);
  const titleStats = el("div", "stats-line title-stats");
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
  titlePanel.append(titleChassis, titleActions, titleStats, resetBtn);
  title.append(titlePanel);

  const metaScreen = el("div", "overlay interactive hidden");
  const metaPanel = el("div", "panel panel-meta");
  const metaHeader = el("div", "meta-header");
  metaHeader.append(el("h2", "", "Hangar"), el("p", "", "Maîtrises persistantes, paliers et bonus partagés."));
  const metaTabs = el("div", "meta-tabs");
  const weaponsTabBtn = el("button", "meta-tab interactive", "Armes");
  const chassisTabBtn = el("button", "meta-tab interactive", "Exo-squelettes");
  const bonusesTabBtn = el("button", "meta-tab interactive", "Bonus partagés");
  weaponsTabBtn.type = "button";
  chassisTabBtn.type = "button";
  bonusesTabBtn.type = "button";
  metaTabs.append(weaponsTabBtn, chassisTabBtn, bonusesTabBtn);
  const metaBody = el("div", "meta-body");
  const backBtn = el("button", "primary interactive", "Retour");
  backBtn.type = "button";
  metaPanel.append(metaHeader, metaTabs, metaBody, backBtn);
  metaScreen.append(metaPanel);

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

  host.append(hud, title, metaScreen, levelUp, pause, gameOver);
  if (import.meta.env.DEV) {
    host.append(devPanel);
  }

  let lastHudKey = "";
  let selectedChassisId = DEFAULT_CHASSIS_ID;
  let lastSave: SaveData | null = null;
  let metaTab: MetaTab = "weapons";
  let metaOpen = false;

  const hideRunOverlays = (): void => {
    setHidden(levelUp, true);
    setHidden(pause, true);
    setHidden(gameOver, true);
  };

  const hideMenus = (): void => {
    setHidden(title, true);
    setHidden(metaScreen, true);
    metaOpen = false;
  };

  const renderTitle = (save: SaveData): void => {
    lastSave = save;
    disarmReset();
    if (!CHASSIS[selectedChassisId]) {
      selectedChassisId = DEFAULT_CHASSIS_ID;
    }
    hideMenus();
    setHidden(title, false);
    setHidden(hud, true);
    hideRunOverlays();
    setHidden(devPanel, true);
    setHidden(invincibleBadge, true);
    titleChassis.replaceChildren(el("div", "hud-label", "Exo-squelette"));
    const chassisGrid = el("div", "chassis-grid");
    for (const row of titleChassisRows(save.chassis, save.weapons)) {
      const card = el("button", "chassis-card interactive");
      card.type = "button";
      if (row.id === selectedChassisId) {
        card.classList.add("selected");
      }
      const head = el("div", "chassis-card-head");
      head.append(el("strong", "", row.name), el("span", "chassis-level", row.levelBadge));
      card.append(
        head,
        el("span", "", row.weapon),
        el("span", "", row.stats),
      );
      card.addEventListener("click", () => {
        selectedChassisId = row.id;
        renderTitle(save);
      });
      chassisGrid.append(card);
    }
    titleChassis.append(chassisGrid);
    titleStats.replaceChildren(
      el("div", "", `Runs ${save.stats.runs}`),
      el("div", "", `Kills ${save.stats.kills}`),
      el("div", "", `Meilleur ${formatTime(save.stats.bestTimeMs)}`),
    );
  };

  const setMetaTab = (tab: MetaTab): void => {
    metaTab = tab;
    weaponsTabBtn.classList.toggle("selected", tab === "weapons");
    chassisTabBtn.classList.toggle("selected", tab === "chassis");
    bonusesTabBtn.classList.toggle("selected", tab === "bonuses");
  };

  const renderMeta = (save: SaveData): void => {
    lastSave = save;
    disarmReset();
    hideMenus();
    metaOpen = true;
    setHidden(metaScreen, false);
    setHidden(hud, true);
    hideRunOverlays();
    setHidden(devPanel, true);
    setHidden(invincibleBadge, true);
    setMetaTab(metaTab);
    metaBody.replaceChildren();

    if (metaTab === "weapons") {
      const list = el("div", "mastery-list");
      for (const row of metaWeaponRows(save.weapons)) {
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
        if (row.neon) {
          block.append(el("div", "mastery-line", row.neon));
        }
        block.append(masteryBar(row.ratio, row.overclock));
        block.append(milestoneList(row.milestones));
        list.append(block);
      }
      metaBody.append(list);
      return;
    }

    if (metaTab === "chassis") {
      const list = el("div", "mastery-list");
      for (const row of metaChassisRows(save.chassis, save.weapons)) {
        const block = el("div", "mastery-row");
        block.append(
          el("div", "mastery-name", row.name),
          el("div", "mastery-line", `Arme de départ · ${row.weapon}`),
          el("div", "mastery-line", row.stats),
          el("div", "mastery-line", row.line),
          el("div", "mastery-line", row.bonus),
        );
        block.append(masteryBar(row.ratio));
        block.append(milestoneList(row.milestones));
        list.append(block);
      }
      metaBody.append(list);
      return;
    }

    const bonuses = liveSharedBonuses({ weaponMastery: save.weapons, chassisMastery: save.chassis });
    const bonusLines = formatSharedBonuses(bonuses).filter(
      (line) => !line.startsWith("Régénération") && !line.startsWith("Nanoréparation"),
    );
    const summary = el("div", "bonus-summary");
    if (bonusLines.length === 0) {
      summary.append(el("div", "mastery-line", "Aucun autre palier actif"));
    } else {
      for (const line of bonusLines) {
        summary.append(el("div", "mastery-line", line));
      }
    }
    summary.append(
      el("div", "mastery-line", `Régénération ${formatHpRegen(bonuses.hpRegenPerSec)}`),
      el("div", "mastery-line", `Nanoréparation ${formatNanorepairHeal(bonuses.nanorepairHeal)}`),
    );
    metaBody.append(summary);
  };

  metaBtn.addEventListener("click", () => {
    if (lastSave) {
      renderMeta(lastSave);
    }
  });
  backBtn.addEventListener("click", () => {
    if (lastSave) {
      renderTitle(lastSave);
    }
  });
  weaponsTabBtn.addEventListener("click", () => {
    metaTab = "weapons";
    if (lastSave) {
      renderMeta(lastSave);
    }
  });
  chassisTabBtn.addEventListener("click", () => {
    metaTab = "chassis";
    if (lastSave) {
      renderMeta(lastSave);
    }
  });
  bonusesTabBtn.addEventListener("click", () => {
    metaTab = "bonuses";
    if (lastSave) {
      renderMeta(lastSave);
    }
  });

  return {
    showTitle: renderTitle,
    showMeta: renderMeta,
    refreshMenu(save: SaveData): void {
      if (metaOpen) {
        renderMeta(save);
        return;
      }
      renderTitle(save);
    },
    isMetaOpen(): boolean {
      return metaOpen;
    },
    showRun(): void {
      disarmReset();
      lastHudKey = "";
      hideMenus();
      setHidden(hud, false);
      hideRunOverlays();
    },
    updateHud(state: GameState): void {
      const hpText = `${Math.ceil(state.player.hp)} / ${Math.ceil(state.player.maxHp)}`;
      const xpText = formatRunXpHud(state.level, state.xp, state.xpToNext);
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
        el("div", "pause-stat", `Vitesse ${formatUiNumber(state.player.moveSpeed)}`),
        el("div", "pause-stat", `Réduction ${formatUiNumber(state.player.damageReduction * 100)} %`),
        el("div", "pause-stat", `Dash ${formatUiNumber(state.player.dashCooldownMaxMs / 1000, 2)} s`),
        el("div", "pause-stat", `Rayon de ramassage ${formatUiNumber(state.player.pickupRadius)} px`),
        el("div", "pause-stat", `Régénération ${formatHpRegen(liveSharedBonuses(state).hpRegenPerSec)}`),
        el("div", "pause-stat", `Nanoréparation ${formatNanorepairHeal(liveSharedBonuses(state).nanorepairHeal)}`),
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
      const bonusLines = formatSharedBonuses(liveSharedBonuses(state)).filter(
        (line) => !line.startsWith("Régénération") && !line.startsWith("Nanoréparation"),
      );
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
