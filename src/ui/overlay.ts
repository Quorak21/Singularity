import {
  BIG_BOSS_NAME,
  BIG_BOSS_PHASE2_HP_RATIO,
  CHANGELOG,
  CHASSIS,
  DEFAULT_CHASSIS_ID,
  DEFAULT_DIFFICULTY_TIER,
  DIFFICULTY_TIERS,
  GAME_VERSION,
  MAX_DIFFICULTY_TIER,
  TIER_2_UNLOCK_HINT,
  MINI_BOSS_NAME,
  OBJECTS,
  ROADMAP_MILESTONES,
  formatRunObjectLine,
  weaponOverclockLevel,
  clampSelectedTier,
  effectiveMasteryXpMultiplier,
  formatDifficultyTierName,
  formatMasteryXpPercent,
  DYNAMIC_EVENTS,
  RADIO_TOWER_CHARGE_MS,
  formatRadioTowerChargeHud,
  radioTowerChargeRatio,
  challengeProgressRatio,
  formatChallengeTimerHud,
  PERKS,
  formatPerkHudTime,
  jackpotSymbolLabel,
  formatJackpotResultLine,
  jackpotTierDef,
  formatJokerHudTime,
  formatForcedJokerLabel,
  jokerBannerFade,
  jokerOutcomeDef,
} from "../data";
import { jackpotDisplayFade, jackpotReelStopped, jackpotReelSymbol, jackpotResultVisible } from "../engine/jackpot";
import { perkMoveSpeedFactor } from "../engine/perks";
import { challengeHudProgress } from "../engine/challengeTerminal";
import { livingBigBoss } from "../engine/boss";
import { playerHitFade } from "../engine/fx";
import { livingMiniBoss } from "../engine/miniboss";
import type { GameState } from "../engine/types";
import type { SaveData } from "../save/schema";
import {
  clamp01,
  formatHpHud,
  formatBigBossHpHud,
  formatMiniBossHpHud,
  formatRunTimerHud,
  formatRunXpHud,
  formatCreditsBalance,
  formatCreditsGain,
  formatCreditsHud,
  formatScrapsHud,
  formatTime,
  formatUiNumber,
  isLowHp,
  runTimerProgress,
} from "./format";
import {
  chassisMasteryProgressRatio,
  formatChassisHpBonus,
  formatChassisMasteryLine,
  formatHpRegen,
  formatMasteryLine,
  formatNanorepairHeal,
  formatOverclockLine,
  formatSharedBonusSummary,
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
import {
  advanceResetConfirm,
  createResetConfirmState,
  disarmResetConfirm,
} from "./resetConfirm";

function radioChargeDisplayMs(state: GameState): number {
  let best = 0;
  for (const tower of state.radioTowers) {
    if (tower.fadeOutMs > 0) {
      continue;
    }
    if (tower.displayChargeMs > best) {
      best = tower.displayChargeMs;
    }
  }
  return best;
}

export interface UiHandlers {
  onStart: () => void;
  onReplay: () => void;
  onMenu: () => void;
  onSelectTier: (tier: number) => void;
  onChooseUpgrade: (upgradeId: string) => void;
  onResume: () => void;
  onResetSave: () => void;
  onDevSpawnMiniBoss?: () => void;
  onDevSpawnBigBoss?: () => void;
  onDevJumpMiniBossNear?: () => void;
  onDevSkipRunTime?: () => void;
  onDevJumpNearEnd?: () => void;
  onDevAddScraps?: () => void;
  onDevAddCredits?: () => void;
  onDevSpawnPerk?: () => void;
  onDevForceJackpot?: () => void;
  onDevSpawnJoker?: () => void;
  onDevCycleJoker?: () => void;
  getAudioSettings?: () => { masterVolume: number; muted: boolean };
  onAudioVolume?: (volume: number) => void;
  onAudioMuteToggle?: () => void;
}

export interface GameUi {
  showTitle: (save: SaveData) => void;
  showMeta: (save: SaveData) => void;
  refreshMenu: (save: SaveData) => void;
  isMetaOpen: () => boolean;
  isNotesOpen: () => boolean;
  closeNotes: () => void;
  showRun: () => void;
  updateHud: (state: GameState) => void;
  showLevelUp: (state: GameState) => void;
  hideLevelUp: () => void;
  showPause: (state: GameState) => void;
  hidePause: () => void;
  showGameOver: (state: GameState, save: SaveData) => void;
  showVictory: (state: GameState, save: SaveData, unlockedTier2?: boolean) => void;
  setDevPanelOpen: (open: boolean) => void;
  isDevPanelOpen: () => boolean;
  getSelectedChassisId: () => string;
  refreshAudioSettings: () => void;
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
  const hudLeft = el("div", "hud-left");
  const hpBlock = el("div", "hud-block hud-vitals");
  const hpHead = el("div", "hud-row");
  const hpLabel = el("div", "hud-label", "PV");
  const hpValue = el("div", "hud-value", "100 / 100");
  hpHead.append(hpLabel, hpValue);
  const hpBar = el("div", "bar hp");
  const hpFill = el("span");
  const dashHead = el("div", "hud-row hud-row-dash");
  const dashLabel = el("div", "hud-label", "Dash");
  dashHead.append(dashLabel);
  const dashBar = el("div", "bar dash");
  const dashFill = el("span");
  dashBar.append(dashFill);
  hpBar.append(hpFill);
  const perkHud = el("div", "hud-perks hidden");
  hpBlock.append(hpHead, hpBar, dashHead, dashBar, perkHud);

  const xpBlock = el("div", "hud-block hud-progress");
  const xpHead = el("div", "hud-row");
  const xpLabel = el("div", "hud-label", "XP");
  const xpValue = el("div", "hud-value", "Niv. 1");
  xpHead.append(xpLabel, xpValue);
  const xpBar = el("div", "bar xp");
  const xpFill = el("span");
  xpBar.append(xpFill);
  xpBlock.append(xpHead, xpBar);
  hudLeft.append(hpBlock, xpBlock);

  const timerBlock = el("div", "hud-timer-block");
  const timer = el("div", "hud-timer", "00:00 / 20:00");
  const timerBar = el("div", "bar run-timer");
  const timerFill = el("span");
  const timerMark = el("i", "hud-timer-mark");
  timerBar.append(timerFill, timerMark);
  const miniBossHud = el("div", "hud-miniboss hidden");
  const miniBossHead = el("div", "hud-boss-head");
  const miniBossLabel = el("div", "hud-miniboss-label", MINI_BOSS_NAME);
  const miniBossBoost = el("div", "hud-relay-boost hidden", "BOOST RELAIS");
  miniBossHead.append(miniBossLabel, miniBossBoost);
  const miniBossBar = el("div", "bar miniboss");
  const miniBossFill = el("span");
  miniBossBar.append(miniBossFill);
  miniBossHud.append(miniBossHead, miniBossBar);
  const bigBossHud = el("div", "hud-bigboss hidden");
  const bigBossHead = el("div", "hud-boss-head");
  const bigBossLabel = el("div", "hud-bigboss-label", BIG_BOSS_NAME);
  const bigBossBoost = el("div", "hud-relay-boost hidden", "BOOST RELAIS");
  bigBossHead.append(bigBossLabel, bigBossBoost);
  const bigBossBar = el("div", "bar bigboss");
  const bigBossFill = el("span");
  bigBossBar.append(bigBossFill);
  bigBossHud.append(bigBossHead, bigBossBar);
  const eventHud = el("div", "hud-event hidden");
  const eventTitle = el("div", "hud-event-title", "Tempête en cours !");
  const eventBar = el("div", "bar event");
  const eventFill = el("span");
  eventBar.append(eventFill);
  eventHud.append(eventTitle, eventBar);
  const radioHud = el("div", "hud-radio hidden", "Tour radio détectée");
  const radioChargeHud = el("div", "hud-radio-charge hidden");
  const radioChargeTitle = el("div", "hud-radio-charge-title", "Tour radio");
  const radioChargeBar = el("div", "bar radio-charge");
  const radioChargeFill = el("span");
  radioChargeBar.append(radioChargeFill);
  const radioChargeValue = el("div", "hud-radio-charge-value", "0.0 s");
  radioChargeHud.append(radioChargeTitle, radioChargeBar, radioChargeValue);
  const challengeHud = el("div", "hud-challenge-run hidden");
  const challengeTitle = el("div", "hud-challenge-title", "Horde marquée");
  const challengeGoal = el("div", "hud-challenge-goal", "Éliminer la horde marquée");
  const challengeBar = el("div", "bar challenge-run");
  const challengeFill = el("span");
  challengeBar.append(challengeFill);
  const challengeValue = el("div", "hud-challenge-value", "0.0 s");
  challengeHud.append(challengeTitle, challengeGoal, challengeBar, challengeValue);
  const challengeBanner = el("div", "hud-challenge-banner hidden", "Défi réussi");
  const jackpotRollHud = el("div", "hud-jackpot-roll hidden");
  const jackpotReels = el("div", "hud-jackpot-reels");
  const jackpotReelEls = [0, 1, 2].map(() => {
    const reel = el("div", "hud-jackpot-reel", "Scraps");
    jackpotReels.append(reel);
    return reel;
  });
  const jackpotResult = el("div", "hud-jackpot-result hidden", "");
  jackpotRollHud.append(jackpotReels, jackpotResult);
  const jackpotBanner = el("div", "hud-jackpot-banner hidden", "JACKPOT !");
  const jokerBanner = el("div", "hud-joker-banner hidden");
  const jokerBannerTitle = el("div", "hud-joker-banner-title", "Joker");
  const jokerBannerDetail = el("div", "hud-joker-banner-detail", "");
  jokerBanner.append(jokerBannerTitle, jokerBannerDetail);
  const jokerHud = el("div", "hud-joker-list hidden");
  timerBlock.append(timer, timerBar, miniBossHud, bigBossHud);
  const hudTop = el("div", "hud-top");
  hudTop.append(
    timerBlock,
    eventHud,
    radioHud,
    radioChargeHud,
    challengeHud,
    challengeBanner,
    jackpotRollHud,
    jackpotBanner,
    jokerBanner,
  );
  const metaHud = el("div", "hud-meta");
  const palierHud = el("div", "hud-palier", "Palier 1");
  const kills = el("div", "hud-kills", "Kills 0");
  const scraps = el("div", "hud-scraps", "Scraps 0");
  const creditsHud = el("div", "hud-credits", "Crédits 0");
  metaHud.append(palierHud, kills, scraps, creditsHud);
  const invincibleBadge = el("div", "dev-badge hidden", "DEV · INVINCIBLE");
  const hudPauseHint = el("div", "hud-hint", "Tab · Pause");
  hud.append(hudLeft, hudTop, jokerHud, metaHud, invincibleBadge, hudPauseHint);

  const devPanel = el("div", "dev-panel hidden");
  let jokerCycleBtn: HTMLButtonElement | null = null;
  if (import.meta.env.DEV) {
    const devTitle = el("div", "dev-panel-title", "DEV · SPAWN");
    const devList = el("div", "dev-panel-list");
    const miniBossBtn = el("button", "dev-spawn interactive", "Spawn Mini-boss");
    miniBossBtn.type = "button";
    miniBossBtn.addEventListener("click", () => handlers.onDevSpawnMiniBoss?.());
    const bigBossBtn = el("button", "dev-spawn interactive", "Spawn Gros Boss");
    bigBossBtn.type = "button";
    bigBossBtn.addEventListener("click", () => handlers.onDevSpawnBigBoss?.());
    const perkBtn = el("button", "dev-spawn interactive", "Spawn Perk");
    perkBtn.type = "button";
    perkBtn.addEventListener("click", () => handlers.onDevSpawnPerk?.());
    const jackpotBtn = el("button", "dev-spawn interactive", "Forcer JACKPOT");
    jackpotBtn.type = "button";
    jackpotBtn.addEventListener("click", () => handlers.onDevForceJackpot?.());
    const jokerBtn = el("button", "dev-spawn interactive", "Spawn Joker");
    jokerBtn.type = "button";
    jokerBtn.addEventListener("click", () => handlers.onDevSpawnJoker?.());
    jokerCycleBtn = el("button", "dev-spawn interactive", "Joker : aléatoire");
    jokerCycleBtn.type = "button";
    jokerCycleBtn.addEventListener("click", () => handlers.onDevCycleJoker?.());
    devList.append(miniBossBtn, bigBossBtn, perkBtn, jackpotBtn, jokerBtn, jokerCycleBtn);
    const timeTitle = el("div", "dev-panel-title", "DEV · TEMPS");
    const timeList = el("div", "dev-panel-list");
    const skipTimeBtn = el("button", "dev-spawn interactive", "+2 min");
    skipTimeBtn.type = "button";
    skipTimeBtn.addEventListener("click", () => handlers.onDevSkipRunTime?.());
    const miniBossNearBtn = el("button", "dev-spawn interactive", "Aller à 09:50");
    miniBossNearBtn.type = "button";
    miniBossNearBtn.addEventListener("click", () => handlers.onDevJumpMiniBossNear?.());
    const nearEndBtn = el("button", "dev-spawn interactive", "Aller à 19:50");
    nearEndBtn.type = "button";
    nearEndBtn.addEventListener("click", () => handlers.onDevJumpNearEnd?.());
    timeList.append(skipTimeBtn, miniBossNearBtn, nearEndBtn);
    const scrapTitle = el("div", "dev-panel-title", "DEV · SCRAPS");
    const scrapList = el("div", "dev-panel-list");
    const scrapBtn = el("button", "dev-spawn interactive", "+200 Scraps");
    scrapBtn.type = "button";
    scrapBtn.addEventListener("click", () => handlers.onDevAddScraps?.());
    const creditBtn = el("button", "dev-spawn interactive", "+10 Crédits");
    creditBtn.type = "button";
    creditBtn.addEventListener("click", () => handlers.onDevAddCredits?.());
    scrapList.append(scrapBtn, creditBtn);
    devPanel.append(devTitle, devList, timeTitle, timeList, scrapTitle, scrapList);
  }

  const title = el("div", "overlay overlay-title interactive");
  const titlePanel = el("div", "panel panel-wide panel-title");
  const titleBody = el("div", "title-body");
  titleBody.append(
    el("h1", "", "Singularity"),
    el("p", "title-subtitle", "Greybox — survivre 20 min dans l'usine morte."),
  );
  const titleChassis = el("div", "chassis-select");
  const titleTiers = el("div", "tier-select");
  const titleFooter = el("div", "title-footer");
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
  const resetConfirm = createResetConfirmState();
  const disarmReset = (): void => {
    disarmResetConfirm(resetConfirm);
    resetBtn.textContent = "Réinitialiser la sauvegarde";
    resetBtn.classList.remove("armed");
  };
  resetBtn.addEventListener("click", (event) => {
    const result = advanceResetConfirm(resetConfirm, performance.now(), event.detail);
    if (result === "armed") {
      resetBtn.textContent = "Confirmer la remise à zéro ?";
      resetBtn.classList.add("armed");
      return;
    }
    if (result !== "confirmed") {
      return;
    }
    disarmReset();
    handlers.onResetSave();
  });
  startBtn.addEventListener("click", disarmReset);
  titleBody.append(titleChassis, titleTiers);
  const titleAudio = el("div", "audio-settings");
  titleFooter.append(titleActions, titleStats, titleAudio, resetBtn);
  titlePanel.append(titleBody, titleFooter);
  const versionBadge = el("button", "version-badge interactive", `v${GAME_VERSION}`);
  versionBadge.type = "button";
  versionBadge.setAttribute("aria-label", `Notes de version ${GAME_VERSION}`);
  title.append(titlePanel, versionBadge);

  const notesScreen = el("div", "overlay interactive hidden");
  const notesPanel = el("div", "panel panel-notes");
  const notesHeader = el("div", "notes-header");
  notesHeader.append(
    el("h2", "", `Singularity v${GAME_VERSION}`),
    el("p", "", "Changelog rapide et roadmap pour les tests."),
  );
  const notesTabs = el("div", "notes-tabs");
  const changelogTabBtn = el("button", "notes-tab interactive selected", "Changelog");
  const roadmapTabBtn = el("button", "notes-tab interactive", "Roadmap");
  changelogTabBtn.type = "button";
  roadmapTabBtn.type = "button";
  notesTabs.append(changelogTabBtn, roadmapTabBtn);
  const notesBody = el("div", "notes-body");
  const changelogBlock = el("div", "notes-section");
  for (const entry of CHANGELOG) {
    const row = el("div", "notes-row");
    row.append(el("strong", "", entry.title), el("span", "", entry.detail));
    changelogBlock.append(row);
  }
  const roadmapBlock = el("div", "notes-section hidden");
  for (const entry of ROADMAP_MILESTONES) {
    const row = el("div", "notes-row");
    row.append(el("strong", "", entry.title), el("span", "", entry.detail));
    roadmapBlock.append(row);
  }
  notesBody.append(changelogBlock, roadmapBlock);
  const closeNotesBtn = el("button", "primary interactive", "Fermer");
  closeNotesBtn.type = "button";
  notesPanel.append(notesHeader, notesTabs, notesBody, closeNotesBtn);
  notesScreen.append(notesPanel);

  const metaScreen = el("div", "overlay interactive hidden");
  const metaPanel = el("div", "panel panel-meta");
  const metaHeader = el("div", "meta-header");
  const metaCredits = el("p", "hangar-credits", "Crédits 0");
  metaHeader.append(
    el("h2", "", "Hangar"),
    el("p", "", "Maîtrises persistantes, paliers et bonus partagés."),
    metaCredits,
  );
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
  const levelPanel = el("div", "panel panel-levelup");
  const levelTitle = el("h2", "", "Niveau supérieur");
  const upgradeGrid = el("div", "upgrade-grid");
  levelPanel.append(levelTitle, upgradeGrid);
  levelUp.append(levelPanel);

  const pause = el("div", "overlay interactive hidden");
  const pausePanel = el("div", "panel panel-wide panel-pause");
  const pauseTitle = el("h2", "", "Pause");
  const pauseHint = el("p", "", "Tab ou Reprendre pour continuer. Stats live de l'exo-squelette et des armes.");
  const pauseBody = el("div", "pause-body");
  const resumeBtn = el("button", "primary interactive", "Reprendre");
  resumeBtn.type = "button";
  resumeBtn.addEventListener("click", handlers.onResume);
  const pauseAudio = el("div", "audio-settings");
  pausePanel.append(pauseTitle, pauseHint, pauseAudio, pauseBody, resumeBtn);
  pause.append(pausePanel);

  const gameOver = el("div", "overlay interactive hidden");
  const overPanel = el("div", "panel panel-wide panel-gameover");
  const overTitle = el("h2", "", "Exo-squelette hors service");
  overPanel.append(overTitle);
  const overStats = el("div", "stats-line");
  const overUnlock = el("p", "victory-unlock hidden", "");
  const overMastery = el("div", "mastery-list gameover-mastery");
  const overPersist = el("p", "", "");
  const replayBtn = el("button", "primary interactive", "Rejouer");
  replayBtn.type = "button";
  replayBtn.addEventListener("click", handlers.onReplay);
  const menuBtn = el("button", "primary interactive", "Menu titre");
  menuBtn.type = "button";
  menuBtn.addEventListener("click", handlers.onMenu);
  const overActions = el("div", "overlay-actions");
  overActions.append(replayBtn, menuBtn);
  overPanel.append(overStats, overUnlock, overMastery, overPersist, overActions);
  gameOver.append(overPanel);

  host.append(hud, title, metaScreen, notesScreen, levelUp, pause, gameOver);
  if (import.meta.env.DEV) {
    host.append(devPanel);
  }

  const renderAudioSettings = (hostNode: HTMLElement): void => {
    const settings = handlers.getAudioSettings?.() ?? { masterVolume: 0.72, muted: false };
    hostNode.replaceChildren();
    const label = el("div", "hud-label", settings.muted ? "Son · muet (M)" : "Son");
    const muteBtn = el("button", "secondary interactive audio-mute", settings.muted ? "Réactiver" : "Muet");
    muteBtn.type = "button";
    muteBtn.addEventListener("click", () => {
      handlers.onAudioMuteToggle?.();
      renderAudioSettings(titleAudio);
      renderAudioSettings(pauseAudio);
    });
    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "100";
    slider.step = "1";
    slider.value = `${Math.round(settings.masterVolume * 100)}`;
    slider.className = "audio-volume interactive";
    slider.setAttribute("aria-label", "Volume principal");
    slider.addEventListener("input", () => {
      handlers.onAudioVolume?.(Number(slider.value) / 100);
      renderAudioSettings(titleAudio);
      renderAudioSettings(pauseAudio);
    });
    hostNode.append(label, slider, muteBtn);
  };
  renderAudioSettings(titleAudio);
  renderAudioSettings(pauseAudio);

  let lastHudKey = "";
  let selectedChassisId = DEFAULT_CHASSIS_ID;
  let lastSave: SaveData | null = null;
  let metaTab: MetaTab = "weapons";
  let metaOpen = false;
  let notesOpen = false;

  const setNotesTab = (tab: "changelog" | "roadmap"): void => {
    changelogTabBtn.classList.toggle("selected", tab === "changelog");
    roadmapTabBtn.classList.toggle("selected", tab === "roadmap");
    setHidden(changelogBlock, tab !== "changelog");
    setHidden(roadmapBlock, tab !== "roadmap");
  };

  const closeNotes = (): void => {
    notesOpen = false;
    setHidden(notesScreen, true);
  };

  const openNotes = (): void => {
    notesOpen = true;
    setNotesTab("changelog");
    setHidden(notesScreen, false);
  };

  changelogTabBtn.addEventListener("click", () => {
    setNotesTab("changelog");
  });
  roadmapTabBtn.addEventListener("click", () => {
    setNotesTab("roadmap");
  });

  const hideRunOverlays = (): void => {
    setHidden(levelUp, true);
    setHidden(pause, true);
    setHidden(gameOver, true);
  };

  const hideMenus = (): void => {
    setHidden(title, true);
    setHidden(metaScreen, true);
    closeNotes();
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
    closeNotes();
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
        el("span", "", row.slots),
      );
      card.addEventListener("click", () => {
        selectedChassisId = row.id;
        renderTitle(save);
      });
      chassisGrid.append(card);
    }
    titleChassis.append(chassisGrid);

    const selectedTier = clampSelectedTier(save.account.selectedTier, save.account.highestUnlockedTier);
    titleTiers.replaceChildren(el("div", "hud-label", "Palier"));
    const tierRow = el("div", "tier-row");
    for (let tierId = DEFAULT_DIFFICULTY_TIER; tierId <= MAX_DIFFICULTY_TIER; tierId += 1) {
      const def = DIFFICULTY_TIERS[tierId];
      if (!def) {
        continue;
      }
      const unlocked = save.account.highestUnlockedTier >= tierId;
      const button = el("button", unlocked ? "tier-card interactive" : "tier-card locked");
      button.type = "button";
      button.disabled = !unlocked;
      if (tierId === selectedTier) {
        button.classList.add("selected");
      }
      button.append(el("strong", "", def.name));
      if (!unlocked) {
        button.append(el("span", "", def.unlockHint || TIER_2_UNLOCK_HINT));
      } else {
        const masteryMul = effectiveMasteryXpMultiplier(tierId, save.account.highestUnlockedTier);
        button.append(el("span", "", `Gain XP maîtrise : ${formatMasteryXpPercent(masteryMul)}`));
      }
      if (unlocked) {
        button.addEventListener("click", () => {
          handlers.onSelectTier(tierId);
        });
      }
      tierRow.append(button);
    }
    titleTiers.append(tierRow);
    const selectedMastery = effectiveMasteryXpMultiplier(selectedTier, save.account.highestUnlockedTier);
    titleTiers.append(
      el("div", "tier-mastery", `Gain XP maîtrise : ${formatMasteryXpPercent(selectedMastery)}`),
    );
    if (selectedTier === DEFAULT_DIFFICULTY_TIER && save.account.highestUnlockedTier >= MAX_DIFFICULTY_TIER) {
      titleTiers.append(
        el(
          "div",
          "tier-warning",
          `Gain XP maîtrise réduit : ${formatMasteryXpPercent(selectedMastery)} — passe en Palier 2`,
        ),
      );
    }

    titleStats.replaceChildren(
      el("div", "", `Runs ${save.stats.runs}`),
      el("div", "", `Kills ${save.stats.kills}`),
      el("div", "", `Meilleur ${formatTime(save.stats.bestTimeMs)}`),
      el("div", "credits-gain", formatCreditsBalance(save.account.credits)),
    );
    renderAudioSettings(titleAudio);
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
    metaCredits.textContent = formatCreditsBalance(save.account.credits);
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
          el("div", "mastery-line", row.slots),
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
    const summary = el("div", "bonus-summary");
    for (const line of formatSharedBonusSummary(bonuses)) {
      summary.append(el("div", "mastery-line", line));
    }
    metaBody.append(summary);
  };

  versionBadge.addEventListener("click", () => {
    openNotes();
  });
  closeNotesBtn.addEventListener("click", () => {
    closeNotes();
  });
  notesScreen.addEventListener("click", (event) => {
    if (event.target === notesScreen) {
      closeNotes();
    }
  });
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

  const renderRunEnd = (
    state: GameState,
    save: SaveData,
    victory: boolean,
    unlockedTier2 = false,
  ): void => {
    setHidden(levelUp, true);
    setHidden(pause, true);
    setHidden(devPanel, true);
    setHidden(gameOver, false);
    overPanel.classList.toggle("victory", victory);
    overTitle.textContent = victory ? "Victoire · Noyau Oméga détruit" : "Exo-squelette hors service";
    overStats.replaceChildren(
      el("div", "", formatDifficultyTierName(state.tier)),
      el("div", "", `Temps ${formatTime(state.timeMs)}`),
      el("div", "", `Kills ${state.kills}`),
      el("div", "", formatScrapsHud(state.scraps)),
      el("div", "credits-gain", formatCreditsGain(state.credits)),
      el("div", "", `Niveau ${state.level}`),
    );
    if (victory && unlockedTier2) {
      overUnlock.textContent = "Palier 2 débloqué — ennemis plus coriaces, maîtrise plus rentable.";
      setHidden(overUnlock, false);
    } else {
      overUnlock.textContent = "";
      setHidden(overUnlock, true);
    }
    overMastery.replaceChildren();
    for (const line of gameOverChassisLines(state)) {
      overMastery.append(el("div", "mastery-line", line));
    }
    for (const line of gameOverMasteryLines(state)) {
      overMastery.append(el("div", "mastery-line", line));
    }
    overPersist.textContent = `Compte — Runs ${save.stats.runs} · Kills ${save.stats.kills} · Meilleur ${formatTime(save.stats.bestTimeMs)} · ${formatCreditsBalance(save.account.credits)}`;
  };

  return {
    refreshAudioSettings(): void {
      renderAudioSettings(titleAudio);
      renderAudioSettings(pauseAudio);
    },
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
    isNotesOpen(): boolean {
      return notesOpen;
    },
    closeNotes,
    showRun(): void {
      disarmReset();
      lastHudKey = "";
      hideMenus();
      setHidden(hud, false);
      hideRunOverlays();
    },
    updateHud(state: GameState): void {
      const hpText = formatHpHud(state.player.hp, state.player.maxHp);
      const xpText = formatRunXpHud(state.level, state.xp, state.xpToNext);
      const timerText = formatRunTimerHud(state.timeMs);
      const timerProgress = runTimerProgress(state.timeMs);
      const palierText = formatDifficultyTierName(state.tier);
      const killsText = `Kills ${state.kills}`;
      const scrapsText = formatScrapsHud(state.scraps);
      const creditsText = formatCreditsHud(state.credits);
      const dashMax = Math.max(1, state.player.dashCooldownMaxMs);
      const dashReady = !state.player.dashing && state.player.dashCooldownMs <= 0;
      const dashCharge = dashReady ? 1 : 1 - clamp01(state.player.dashCooldownMs / dashMax);
      const lowHp = isLowHp(state.player.hp, state.player.maxHp);
      const miniBoss = livingMiniBoss(state);
      const miniBossText = miniBoss
        ? formatMiniBossHpHud(MINI_BOSS_NAME, miniBoss.hp, miniBoss.maxHp)
        : "";
      const miniBossRatio = miniBoss && miniBoss.maxHp > 0 ? clamp01(miniBoss.hp / miniBoss.maxHp) : 0;
      const miniBossBoosted = Boolean(miniBoss?.supportBuffed);
      const bigBoss = livingBigBoss(state);
      const bigBossPhase2 = Boolean(
        bigBoss && bigBoss.maxHp > 0 && bigBoss.hp / bigBoss.maxHp < BIG_BOSS_PHASE2_HP_RATIO,
      );
      const bigBossText = bigBoss
        ? formatBigBossHpHud(BIG_BOSS_NAME, bigBoss.hp, bigBoss.maxHp, bigBossPhase2)
        : "";
      const bigBossRatio = bigBoss && bigBoss.maxHp > 0 ? clamp01(bigBoss.hp / bigBoss.maxHp) : 0;
      const bigBossBoosted = Boolean(bigBoss?.supportBuffed);
      const activeEvent = state.activeEvent;
      const eventDef = activeEvent ? DYNAMIC_EVENTS[activeEvent.id] : undefined;
      const eventTitleText = eventDef?.hudTitle ?? "";
      const eventRatio =
        activeEvent && activeEvent.durationMs > 0
          ? clamp01(activeEvent.remainingMs / activeEvent.durationMs)
          : 0;
      const hitPulse = playerHitFade(state.player.hitFlashMs);
      hpBar.classList.toggle("hit", hitPulse > 0.02);
      if (hitPulse > 0.02) {
        hpBar.style.boxShadow = `0 0 ${5 + 7 * hitPulse}px rgba(255, 77, 109, ${0.16 + 0.26 * hitPulse})`;
        hpFill.style.filter = `brightness(${1 + 0.18 * hitPulse})`;
      } else {
        hpBar.style.boxShadow = "";
        hpFill.style.filter = "";
      }

      const hudKey = [
        hpText,
        xpText,
        timerText,
        timerProgress.toFixed(3),
        palierText,
        killsText,
        scrapsText,
        creditsText,
        dashCharge.toFixed(3),
        dashReady ? "1" : "0",
        state.player.dashing ? "1" : "0",
        lowHp ? "1" : "0",
        state.invincible ? "1" : "0",
        miniBossText,
        miniBossRatio.toFixed(3),
        miniBossBoosted ? "1" : "0",
        bigBossText,
        bigBossRatio.toFixed(3),
        bigBossPhase2 ? "1" : "0",
        bigBossBoosted ? "1" : "0",
        eventTitleText,
        eventRatio.toFixed(3),
        activeEvent?.id ?? "",
        state.radioTowerHudMs > 0 ? "1" : "0",
        radioChargeDisplayMs(state).toFixed(0),
        state.activeChallenge?.id ?? "",
        state.activeChallenge?.remainingMs.toFixed(0) ?? "",
        challengeHudProgress(state)?.detail ?? "",
        state.challengeBanner ?? "",
        state.challengeBannerMs > 0 ? "1" : "0",
        state.jackpotBanner ?? "",
        state.jackpotBannerMs > 0 ? "1" : "0",
        state.jokerBanner ?? "",
        state.jokerBannerDetail ?? "",
        state.jokerBannerMs.toFixed(0),
        state.activeJokers
          .filter((joker) => joker.remainingMs > 0)
          .map((joker) => `${joker.id}:${joker.remainingMs.toFixed(0)}`)
          .join(","),
        state.jokerBannerQueue.map((banner) => banner.title).join(","),
        state.devJokerOutcome ?? "",
        state.jackpotRoll
          ? `${jackpotReelStopped(state.jackpotRoll, 0) ? "1" : "0"}${jackpotReelStopped(state.jackpotRoll, 1) ? "1" : "0"}${jackpotReelStopped(state.jackpotRoll, 2) ? "1" : "0"}:${state.jackpotRoll.reels.join(",")}:${jackpotDisplayFade(state.jackpotRoll).toFixed(2)}:${jackpotResultVisible(state.jackpotRoll) ? "1" : "0"}`
          : "",
        state.activePerks
          .map((perk) => `${perk.id}:${perk.remainingMs.toFixed(0)}:${perk.shieldHp.toFixed(1)}`)
          .join(","),
      ].join("|");
      if (hudKey === lastHudKey) {
        return;
      }
      lastHudKey = hudKey;

      hpValue.textContent = hpText;
      hpFill.style.width = `${clamp01(state.player.hp / state.player.maxHp) * 100}%`;
      hpBar.classList.toggle("low", lowHp);
      xpValue.textContent = xpText;
      xpFill.style.width = `${clamp01(state.xp / state.xpToNext) * 100}%`;
      timer.textContent = timerText;
      timerFill.style.width = `${timerProgress * 100}%`;
      palierHud.textContent = palierText;
      kills.textContent = killsText;
      scraps.textContent = scrapsText;
      creditsHud.textContent = creditsText;
      dashFill.style.width = `${dashCharge * 100}%`;
      dashBar.classList.toggle("ready", dashReady);
      dashBar.classList.toggle("active", state.player.dashing);
      setHidden(invincibleBadge, !import.meta.env.DEV || !state.invincible);
      if (miniBoss) {
        miniBossLabel.textContent = miniBossText;
        miniBossFill.style.width = `${miniBossRatio * 100}%`;
        setHidden(miniBossBoost, !miniBossBoosted);
        setHidden(miniBossHud, false);
      } else {
        setHidden(miniBossBoost, true);
        setHidden(miniBossHud, true);
      }
      if (bigBoss) {
        bigBossLabel.textContent = bigBossText;
        bigBossFill.style.width = `${bigBossRatio * 100}%`;
        bigBossHud.classList.toggle("phase2", bigBossPhase2);
        setHidden(bigBossBoost, !bigBossBoosted);
        setHidden(bigBossHud, false);
      } else {
        bigBossHud.classList.remove("phase2");
        setHidden(bigBossBoost, true);
        setHidden(bigBossHud, true);
      }
      if (activeEvent && eventDef) {
        eventTitle.textContent = eventTitleText;
        eventFill.style.width = `${eventRatio * 100}%`;
        eventHud.classList.toggle("energy-outage", activeEvent.id === "energyOutage");
        eventHud.classList.toggle("gravity-shift", activeEvent.id === "gravityShift");
        setHidden(eventHud, false);
      } else {
        eventHud.classList.remove("energy-outage", "gravity-shift");
        setHidden(eventHud, true);
      }
      setHidden(radioHud, state.radioTowerHudMs <= 0);
      const chargeDisplayMs = radioChargeDisplayMs(state);
      if (chargeDisplayMs > 0) {
        radioChargeFill.style.width = `${radioTowerChargeRatio(chargeDisplayMs, RADIO_TOWER_CHARGE_MS) * 100}%`;
        radioChargeValue.textContent = formatRadioTowerChargeHud(chargeDisplayMs);
        setHidden(radioChargeHud, false);
      } else {
        setHidden(radioChargeHud, true);
      }
      const challengeView = challengeHudProgress(state);
      if (challengeView) {
        challengeTitle.textContent = challengeView.name;
        challengeGoal.textContent = challengeView.goal;
        challengeFill.style.width = `${challengeProgressRatio(challengeView.remainingMs, challengeView.durationMs) * 100}%`;
        challengeValue.textContent = formatChallengeTimerHud(challengeView.remainingMs);
        setHidden(challengeHud, false);
      } else {
        setHidden(challengeHud, true);
      }
      if (state.challengeBanner && state.challengeBannerMs > 0) {
        challengeBanner.textContent =
          state.challengeBanner === "success" ? "Défi réussi" : "Défi échoué";
        challengeBanner.classList.toggle("fail", state.challengeBanner === "fail");
        setHidden(challengeBanner, false);
      } else {
        challengeBanner.classList.remove("fail");
        setHidden(challengeBanner, true);
      }
      if (state.jackpotRoll) {
        const fade = jackpotDisplayFade(state.jackpotRoll);
        for (let i = 0; i < jackpotReelEls.length; i += 1) {
          const reel = jackpotReelEls[i];
          if (reel) {
            reel.textContent = jackpotReelStopped(state.jackpotRoll, i)
              ? jackpotSymbolLabel(jackpotReelSymbol(state.jackpotRoll, i))
              : "···";
          }
        }
        if (jackpotResultVisible(state.jackpotRoll)) {
          jackpotResult.textContent = formatJackpotResultLine(
            jackpotTierDef(state.jackpotRoll.tier).banner,
            state.jackpotRoll.amount,
          );
          setHidden(jackpotResult, false);
        } else {
          setHidden(jackpotResult, true);
        }
        jackpotRollHud.style.opacity = `${fade}`;
        setHidden(jackpotRollHud, false);
      } else {
        jackpotRollHud.style.opacity = "1";
        setHidden(jackpotResult, true);
        setHidden(jackpotRollHud, true);
      }
      if (state.jackpotBanner && state.jackpotBannerMs > 0) {
        jackpotBanner.textContent = state.jackpotBanner;
        jackpotBanner.style.opacity = state.jackpotRoll ? `${jackpotDisplayFade(state.jackpotRoll)}` : "1";
        setHidden(jackpotBanner, false);
      } else {
        jackpotBanner.style.opacity = "1";
        setHidden(jackpotBanner, true);
      }
      if (state.jokerBanner && state.jokerBannerMs > 0) {
        jokerBannerTitle.textContent = state.jokerBanner;
        jokerBannerDetail.textContent = state.jokerBannerDetail ?? "";
        jokerBanner.style.opacity = `${jokerBannerFade(state.jokerBannerMs)}`;
        setHidden(jokerBanner, false);
      } else {
        jokerBanner.style.opacity = "1";
        setHidden(jokerBanner, true);
      }
      const liveJokers = state.activeJokers.filter((joker) => joker.remainingMs > 0);
      jokerHud.replaceChildren();
      if (liveJokers.length === 0) {
        setHidden(jokerHud, true);
      } else {
        setHidden(jokerHud, false);
        for (const joker of liveJokers) {
          const outcome = jokerOutcomeDef(joker.id);
          const chip = el("div", "hud-joker");
          const name = el("span", "hud-joker-name", outcome.id === "apocalypse" ? "APOCALYPSE" : outcome.name);
          const time = el("span", "hud-joker-time", formatJokerHudTime(joker.remainingMs));
          chip.append(name, time);
          jokerHud.append(chip);
        }
      }
      if (jokerCycleBtn) {
        jokerCycleBtn.textContent = formatForcedJokerLabel(state.devJokerOutcome);
      }
      perkHud.replaceChildren();
      if (state.activePerks.length === 0) {
        setHidden(perkHud, true);
      } else {
        setHidden(perkHud, false);
        for (const perk of state.activePerks) {
          const def = PERKS[perk.id];
          const chip = el("div", `hud-perk hud-perk-${perk.id}`);
          const name = el("span", "hud-perk-name", def.name);
          const time = el("span", "hud-perk-time", formatPerkHudTime(perk.remainingMs));
          chip.append(name, time);
          perkHud.append(chip);
        }
      }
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
      renderAudioSettings(pauseAudio);
      pauseBody.replaceChildren();

      const chassis = el("div", "pause-section");
      const chassisDef = CHASSIS[state.chassisId];
      const chassisProgress = state.chassisMastery[state.chassisId];
      chassis.append(el("div", "hud-label", chassisDef ? `Exo-squelette · ${chassisDef.name}` : "Exo-squelette"));
      chassis.append(
        el("div", "pause-stat", formatDifficultyTierName(state.tier)),
        el("div", "pause-stat", `PV ${Math.ceil(state.player.hp)} / ${Math.ceil(state.player.maxHp)}`),
        el("div", "pause-stat", formatScrapsHud(state.scraps)),
        el("div", "pause-stat", formatCreditsHud(state.credits)),
        el(
          "div",
          "pause-stat",
          `Vitesse ${formatUiNumber(state.player.moveSpeed * perkMoveSpeedFactor(state))}`,
        ),
        el("div", "pause-stat", `Réduction ${formatUiNumber(state.player.damageReduction * 100)} %`),
        el("div", "pause-stat", `Dash ${formatUiNumber(state.player.dashCooldownMaxMs / 1000, 2)} s`),
        el("div", "pause-stat", `Rayon de ramassage ${formatUiNumber(state.player.pickupRadius)} px`),
        el("div", "pause-stat", `Slots ${state.maxEquippedWeapons}`),
        el("div", "pause-stat", `Régénération ${formatHpRegen(state.sharedBonuses.hpRegenPerSec)}`),
        el("div", "pause-stat", `Nanoréparation ${formatNanorepairHeal(state.sharedBonuses.nanorepairHeal)}`),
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
      const bonusLines = formatSharedBonuses(state.sharedBonuses).filter(
        (line) => !line.startsWith("Régénération") && !line.startsWith("Nanoréparation"),
      );
      chassis.append(
        el(
          "div",
          "pause-stat",
          bonusLines.length > 0 ? `Bonus partagés · ${bonusLines.join(" · ")}` : "Bonus partagés · aucun bonus partagé actif",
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

      const objects = el("div", "pause-section");
      objects.append(el("div", "hud-label", "Objets"));
      const objectEntries = Object.entries(state.runObjects).filter(([, level]) => level > 0);
      if (objectEntries.length === 0) {
        objects.append(el("div", "pause-stat", "Aucun objet"));
      } else {
        for (const [objectId, level] of objectEntries) {
          const def = OBJECTS[objectId];
          if (!def) {
            continue;
          }
          objects.append(el("div", "pause-stat", formatRunObjectLine(def, level)));
        }
      }
      pauseBody.append(objects);
    },
    hidePause(): void {
      setHidden(pause, true);
    },
    showGameOver(state: GameState, save: SaveData): void {
      renderRunEnd(state, save, false);
    },
    showVictory(state: GameState, save: SaveData, unlockedTier2 = false): void {
      renderRunEnd(state, save, true, unlockedTier2);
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
