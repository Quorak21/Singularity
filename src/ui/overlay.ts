import { MAX_EQUIPPED_WEAPONS, WEAPON_SELECT_ORDER, WEAPONS } from "../data";
import type { GameState } from "../engine/types";
import type { SaveData } from "../save/schema";
import { clamp01, formatTime } from "./format";

export interface UiHandlers {
  onStart: () => void;
  onReplay: () => void;
  onChangeWeapon: () => void;
  onMenu: () => void;
  onChooseWeapon: (weaponId: string) => void;
  onChooseUpgrade: (upgradeId: string) => void;
}

export interface GameUi {
  showTitle: (save: SaveData) => void;
  showWeaponSelect: () => void;
  hideWeaponSelect: () => void;
  isWeaponSelectOpen: () => boolean;
  showRun: () => void;
  updateHud: (state: GameState) => void;
  showLevelUp: (state: GameState) => void;
  hideLevelUp: () => void;
  showGameOver: (state: GameState, save: SaveData) => void;
}

const WEAPON_SELECT_COPY: Record<string, string> = {
  pulse: "Tir automatique",
  teslaArc: "Éclair à rebonds",
  orbitalDrones: "Orbite au contact",
};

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
  hud.append(hpBlock, xpBlock, weaponsBlock, meta);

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

  const weaponSelect = el("div", "overlay interactive hidden");
  const weaponPanel = el("div", "panel");
  const weaponTitle = el("h2", "", "Arme de départ");
  const weaponGrid = el("div", "upgrade-grid");
  WEAPON_SELECT_ORDER.forEach((weaponId, index) => {
    const weapon = WEAPONS[weaponId];
    if (!weapon) {
      return;
    }
    const card = el("button", `upgrade-card weapon weapon-${weapon.id} interactive`);
    card.type = "button";
    card.append(
      el("b", "upgrade-index", `${index + 1}`),
      el("strong", "", weapon.name),
      el("span", "", WEAPON_SELECT_COPY[weapon.id] ?? weapon.name),
    );
    card.addEventListener("click", () => handlers.onChooseWeapon(weapon.id));
    weaponGrid.append(card);
  });
  weaponPanel.append(weaponTitle, weaponGrid);
  weaponSelect.append(weaponPanel);

  const levelUp = el("div", "overlay interactive hidden");
  const levelPanel = el("div", "panel");
  const levelTitle = el("h2", "", "Niveau supérieur");
  const upgradeGrid = el("div", "upgrade-grid");
  levelPanel.append(levelTitle, upgradeGrid);
  levelUp.append(levelPanel);

  const gameOver = el("div", "overlay interactive hidden");
  const overPanel = el("div", "panel");
  overPanel.append(el("h2", "", "Châssis hors service"));
  const overStats = el("div", "stats-line");
  const overPersist = el("p", "", "");
  const replayBtn = el("button", "primary interactive", "Rejouer");
  replayBtn.type = "button";
  replayBtn.addEventListener("click", handlers.onReplay);
  const changeWeaponBtn = el("button", "primary interactive", "Changer d'arme");
  changeWeaponBtn.type = "button";
  changeWeaponBtn.style.marginLeft = "10px";
  changeWeaponBtn.addEventListener("click", handlers.onChangeWeapon);
  const menuBtn = el("button", "primary interactive", "Menu");
  menuBtn.type = "button";
  menuBtn.style.marginLeft = "10px";
  menuBtn.addEventListener("click", handlers.onMenu);
  overPanel.append(overStats, overPersist, replayBtn, changeWeaponBtn, menuBtn);
  gameOver.append(overPanel);

  host.append(hud, title, weaponSelect, levelUp, gameOver);

  return {
    showTitle(save: SaveData): void {
      setHidden(title, false);
      setHidden(weaponSelect, true);
      setHidden(hud, true);
      setHidden(levelUp, true);
      setHidden(gameOver, true);
      titleStats.replaceChildren(
        el("div", "", `Runs ${save.stats.runs}`),
        el("div", "", `Kills ${save.stats.kills}`),
        el("div", "", `Meilleur ${formatTime(save.stats.bestTimeMs)}`),
      );
    },
    showWeaponSelect(): void {
      setHidden(title, true);
      setHidden(weaponSelect, false);
      setHidden(hud, true);
      setHidden(levelUp, true);
      setHidden(gameOver, true);
    },
    hideWeaponSelect(): void {
      setHidden(weaponSelect, true);
    },
    isWeaponSelectOpen(): boolean {
      return !weaponSelect.classList.contains("hidden");
    },
    showRun(): void {
      setHidden(title, true);
      setHidden(weaponSelect, true);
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
      const weaponNames = state.weapons.map((weapon) => `${weapon.name} Niv.${weapon.level}`).join(" · ");
      weaponsValue.textContent = `${state.weapons.length}/${MAX_EQUIPPED_WEAPONS} · ${weaponNames}`;

      const dashMax = Math.max(1, state.player.dashCooldownMaxMs);
      const dashReady = !state.player.dashing && state.player.dashCooldownMs <= 0;
      const dashCharge = dashReady ? 1 : 1 - clamp01(state.player.dashCooldownMs / dashMax);
      dashFill.style.width = `${dashCharge * 100}%`;
      dashBar.classList.toggle("ready", dashReady);
      dashBar.classList.toggle("active", state.player.dashing);
    },
    showLevelUp(state: GameState): void {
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
            el("strong", "", `${upgrade.name} · Niv.${upgrade.fromLevel}→${upgrade.toLevel}`),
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
    showGameOver(state: GameState, save: SaveData): void {
      setHidden(levelUp, true);
      setHidden(weaponSelect, true);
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
