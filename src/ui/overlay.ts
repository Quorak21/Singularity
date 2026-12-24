import type { GameState } from "../engine/types";
import type { SaveData } from "../save/schema";
import { clamp01, formatTime } from "./format";

export interface UiHandlers {
  onStart: () => void;
  onReplay: () => void;
  onMenu: () => void;
  onChooseUpgrade: (upgradeId: string) => void;
}

export interface GameUi {
  showTitle: (save: SaveData) => void;
  showRun: () => void;
  updateHud: (state: GameState) => void;
  showLevelUp: (state: GameState) => void;
  hideLevelUp: () => void;
  showGameOver: (state: GameState, save: SaveData) => void;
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

export function createUi(host: HTMLElement, handlers: UiHandlers): GameUi {
  host.replaceChildren();

  const hud = el("div", "hud hidden");
  const hpBlock = el("div", "hud-block");
  const hpLabel = el("div", "hud-label", "PV");
  const hpValue = el("div", "", "100 / 100");
  const hpBar = el("div", "bar hp");
  const hpFill = el("span");
  hpBar.append(hpFill);
  hpBlock.append(hpLabel, hpValue, hpBar);

  const xpBlock = el("div", "hud-block");
  const xpLabel = el("div", "hud-label", "XP");
  const xpValue = el("div", "", "Niv. 1");
  const xpBar = el("div", "bar xp");
  const xpFill = el("span");
  xpBar.append(xpFill);
  xpBlock.append(xpLabel, xpValue, xpBar);

  const dashBlock = el("div", "hud-block hud-dash");
  const dashLabel = el("div", "hud-label", "DASH [SHIFT]");
  const dashValue = el("div", "dash-ready", "PRÊT");
  const dashBar = el("div", "bar dash");
  const dashFill = el("span");
  dashBar.append(dashFill);
  dashBlock.append(dashLabel, dashValue, dashBar);

  const meta = el("div", "hud-meta");
  const timer = el("div", "", "00:00");
  const kills = el("div", "", "Kills 0");
  meta.append(timer, kills);
  hud.append(hpBlock, xpBlock, dashBlock, meta);

  const title = el("div", "overlay interactive");
  const titlePanel = el("div", "panel");
  titlePanel.append(
    el("h1", "", "Singularity"),
    el(
      "p",
      "",
      "Greybox Slice 0 — survivre dans l'usine morte. WASD / ZQSD / flèches. Shift-gauche : dash. Nanoréparation au sol.",
    ),
  );
  const titleStats = el("div", "stats-line");
  const startBtn = el("button", "primary interactive", "Lancer la run");
  startBtn.type = "button";
  startBtn.addEventListener("click", handlers.onStart);
  titlePanel.append(titleStats, startBtn);
  title.append(titlePanel);

  const levelUp = el("div", "overlay interactive hidden");
  const levelPanel = el("div", "panel");
  const levelTitle = el("h2", "", "Niveau supérieur");
  const levelHint = el("p", "", "Choisis une amélioration. Touches 1 / 2 / 3.");
  const upgradeGrid = el("div", "upgrade-grid");
  levelPanel.append(levelTitle, levelHint, upgradeGrid);
  levelUp.append(levelPanel);

  const gameOver = el("div", "overlay interactive hidden");
  const overPanel = el("div", "panel");
  overPanel.append(el("h2", "", "Châssis hors service"));
  const overStats = el("div", "stats-line");
  const overPersist = el("p", "", "");
  const replayBtn = el("button", "primary interactive", "Rejouer");
  replayBtn.type = "button";
  replayBtn.addEventListener("click", handlers.onReplay);
  const menuBtn = el("button", "primary interactive", "Menu");
  menuBtn.type = "button";
  menuBtn.style.marginLeft = "10px";
  menuBtn.addEventListener("click", handlers.onMenu);
  overPanel.append(overStats, overPersist, replayBtn, menuBtn);
  gameOver.append(overPanel);

  host.append(hud, title, levelUp, gameOver);

  return {
    showTitle(save: SaveData): void {
      setHidden(title, false);
      setHidden(hud, true);
      setHidden(levelUp, true);
      setHidden(gameOver, true);
      titleStats.replaceChildren(
        el("div", "", `Runs ${save.stats.runs}`),
        el("div", "", `Kills ${save.stats.kills}`),
        el("div", "", `Meilleur ${formatTime(save.stats.bestTimeMs)}`),
      );
    },
    showRun(): void {
      setHidden(title, true);
      setHidden(hud, false);
      setHidden(levelUp, true);
      setHidden(gameOver, true);
    },
    updateHud(state: GameState): void {
      hpValue.textContent = `${Math.ceil(state.player.hp)} / ${Math.ceil(state.player.maxHp)}`;
      hpFill.style.width = `${clamp01(state.player.hp / state.player.maxHp) * 100}%`;
      xpValue.textContent = `Niv. ${state.level}  ${state.xp} / ${state.xpToNext}`;
      xpFill.style.width = `${clamp01(state.xp / state.xpToNext) * 100}%`;
      timer.textContent = formatTime(state.timeMs);
      kills.textContent = `Kills ${state.kills}`;

      const dashMax = Math.max(1, state.player.dashCooldownMaxMs);
      const dashReady = !state.player.dashing && state.player.dashCooldownMs <= 0;
      const dashCharge = dashReady ? 1 : 1 - clamp01(state.player.dashCooldownMs / dashMax);
      dashFill.style.width = `${dashCharge * 100}%`;
      dashBlock.classList.toggle("ready", dashReady);
      dashBlock.classList.toggle("active", state.player.dashing);
      if (state.player.dashing) {
        dashValue.textContent = "DASH";
        dashValue.className = "dash-active";
      } else if (dashReady) {
        dashValue.textContent = "PRÊT";
        dashValue.className = "dash-ready";
      } else {
        dashValue.textContent = `${(state.player.dashCooldownMs / 1000).toFixed(1)} s`;
        dashValue.className = "dash-cooldown";
      }
    },
    showLevelUp(state: GameState): void {
      setHidden(levelUp, false);
      levelTitle.textContent = `Niveau ${state.level}`;
      upgradeGrid.replaceChildren();
      state.pendingUpgrades.forEach((upgrade, index) => {
        const card = el("button", "upgrade-card interactive");
        card.type = "button";
        card.append(
          el("strong", "", upgrade.name),
          el("span", "", upgrade.description),
          el("em", "", `Choix ${index + 1}`),
        );
        card.addEventListener("click", () => handlers.onChooseUpgrade(upgrade.id));
        upgradeGrid.append(card);
      });
    },
    hideLevelUp(): void {
      setHidden(levelUp, true);
    },
    showGameOver(state: GameState, save: SaveData): void {
      setHidden(levelUp, true);
      setHidden(gameOver, false);
      overStats.replaceChildren(
        el("div", "", `Temps ${formatTime(state.timeMs)}`),
        el("div", "", `Kills ${state.kills}`),
        el("div", "", `Niveau ${state.level}`),
      );
      overPersist.textContent = `Compte — Runs ${save.stats.runs} · Kills ${save.stats.kills} · Meilleur ${formatTime(save.stats.bestTimeMs)}`;
    },
  };
}
