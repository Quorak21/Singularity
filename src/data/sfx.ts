export type SfxId =
  | "enemyHit"
  | "enemyDeath"
  | "playerHurt"
  | "dash"
  | "levelUp"
  | "cardPick"
  | "chestOpen"
  | "radioTowerSuccess"
  | "challengeSuccess"
  | "challengeFail"
  | "eventLightning"
  | "eventOutage"
  | "eventGravity"
  | "lightningStrike"
  | "sniperCharge"
  | "victory"
  | "gameOver";

export interface SfxDef {
  id: SfxId;
  cooldownMs: number;
  maxVoices: number;
  gain: number;
  durationMs: number;
}

export const SFX_MASTER_DEFAULT = 0.72;
export const SFX_VOICE_LIMIT = 8;
export const SFX_PAUSE_DUCK = 0.18;
export const SFX_SETTINGS_KEY = "singularity.settings";

export const SFX: Record<SfxId, SfxDef> = {
  enemyHit: { id: "enemyHit", cooldownMs: 55, maxVoices: 2, gain: 0.09, durationMs: 60 },
  enemyDeath: { id: "enemyDeath", cooldownMs: 70, maxVoices: 2, gain: 0.11, durationMs: 120 },
  playerHurt: { id: "playerHurt", cooldownMs: 90, maxVoices: 1, gain: 0.28, durationMs: 160 },
  dash: { id: "dash", cooldownMs: 120, maxVoices: 1, gain: 0.18, durationMs: 140 },
  levelUp: { id: "levelUp", cooldownMs: 200, maxVoices: 1, gain: 0.22, durationMs: 280 },
  cardPick: { id: "cardPick", cooldownMs: 80, maxVoices: 1, gain: 0.16, durationMs: 120 },
  chestOpen: { id: "chestOpen", cooldownMs: 160, maxVoices: 1, gain: 0.2, durationMs: 220 },
  radioTowerSuccess: { id: "radioTowerSuccess", cooldownMs: 220, maxVoices: 1, gain: 0.22, durationMs: 280 },
  challengeSuccess: { id: "challengeSuccess", cooldownMs: 220, maxVoices: 1, gain: 0.2, durationMs: 260 },
  challengeFail: { id: "challengeFail", cooldownMs: 220, maxVoices: 1, gain: 0.16, durationMs: 240 },
  eventLightning: { id: "eventLightning", cooldownMs: 400, maxVoices: 1, gain: 0.22, durationMs: 360 },
  eventOutage: { id: "eventOutage", cooldownMs: 400, maxVoices: 1, gain: 0.22, durationMs: 420 },
  eventGravity: { id: "eventGravity", cooldownMs: 400, maxVoices: 1, gain: 0.2, durationMs: 380 },
  lightningStrike: { id: "lightningStrike", cooldownMs: 90, maxVoices: 2, gain: 0.14, durationMs: 140 },
  sniperCharge: { id: "sniperCharge", cooldownMs: 220, maxVoices: 1, gain: 0.12, durationMs: 260 },
  victory: { id: "victory", cooldownMs: 800, maxVoices: 1, gain: 0.26, durationMs: 640 },
  gameOver: { id: "gameOver", cooldownMs: 800, maxVoices: 1, gain: 0.24, durationMs: 560 },
};

export const SFX_IDS: ReadonlyArray<SfxId> = [
  "enemyHit",
  "enemyDeath",
  "playerHurt",
  "dash",
  "levelUp",
  "cardPick",
  "chestOpen",
  "radioTowerSuccess",
  "challengeSuccess",
  "challengeFail",
  "eventLightning",
  "eventOutage",
  "eventGravity",
  "lightningStrike",
  "sniperCharge",
  "victory",
  "gameOver",
];
