export type SfxId =
  | "pulseShot"
  | "teslaZap"
  | "droneHit"
  | "enemyHit"
  | "enemyDeath"
  | "playerHurt"
  | "dash"
  | "gemPickup"
  | "scrapPickup"
  | "nanorepair"
  | "levelUp"
  | "cardPick"
  | "chestOpen"
  | "eventLightning"
  | "eventOutage"
  | "eventGravity"
  | "lightningStrike"
  | "eliteSpawn"
  | "miniBossArrive"
  | "bigBossArrive"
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
  pulseShot: { id: "pulseShot", cooldownMs: 70, maxVoices: 2, gain: 0.16, durationMs: 90 },
  teslaZap: { id: "teslaZap", cooldownMs: 90, maxVoices: 2, gain: 0.14, durationMs: 110 },
  droneHit: { id: "droneHit", cooldownMs: 140, maxVoices: 1, gain: 0.07, durationMs: 70 },
  enemyHit: { id: "enemyHit", cooldownMs: 55, maxVoices: 2, gain: 0.09, durationMs: 60 },
  enemyDeath: { id: "enemyDeath", cooldownMs: 70, maxVoices: 2, gain: 0.11, durationMs: 120 },
  playerHurt: { id: "playerHurt", cooldownMs: 90, maxVoices: 1, gain: 0.28, durationMs: 160 },
  dash: { id: "dash", cooldownMs: 120, maxVoices: 1, gain: 0.18, durationMs: 140 },
  gemPickup: { id: "gemPickup", cooldownMs: 45, maxVoices: 2, gain: 0.1, durationMs: 80 },
  scrapPickup: { id: "scrapPickup", cooldownMs: 70, maxVoices: 1, gain: 0.12, durationMs: 90 },
  nanorepair: { id: "nanorepair", cooldownMs: 120, maxVoices: 1, gain: 0.16, durationMs: 180 },
  levelUp: { id: "levelUp", cooldownMs: 200, maxVoices: 1, gain: 0.22, durationMs: 280 },
  cardPick: { id: "cardPick", cooldownMs: 80, maxVoices: 1, gain: 0.16, durationMs: 120 },
  chestOpen: { id: "chestOpen", cooldownMs: 160, maxVoices: 1, gain: 0.2, durationMs: 220 },
  eventLightning: { id: "eventLightning", cooldownMs: 400, maxVoices: 1, gain: 0.22, durationMs: 360 },
  eventOutage: { id: "eventOutage", cooldownMs: 400, maxVoices: 1, gain: 0.22, durationMs: 420 },
  eventGravity: { id: "eventGravity", cooldownMs: 400, maxVoices: 1, gain: 0.2, durationMs: 380 },
  lightningStrike: { id: "lightningStrike", cooldownMs: 90, maxVoices: 2, gain: 0.14, durationMs: 140 },
  eliteSpawn: { id: "eliteSpawn", cooldownMs: 280, maxVoices: 1, gain: 0.18, durationMs: 240 },
  miniBossArrive: { id: "miniBossArrive", cooldownMs: 600, maxVoices: 1, gain: 0.24, durationMs: 420 },
  bigBossArrive: { id: "bigBossArrive", cooldownMs: 800, maxVoices: 1, gain: 0.26, durationMs: 520 },
  sniperCharge: { id: "sniperCharge", cooldownMs: 220, maxVoices: 1, gain: 0.12, durationMs: 260 },
  victory: { id: "victory", cooldownMs: 800, maxVoices: 1, gain: 0.26, durationMs: 640 },
  gameOver: { id: "gameOver", cooldownMs: 800, maxVoices: 1, gain: 0.24, durationMs: 560 },
};

export const SFX_IDS: ReadonlyArray<SfxId> = [
  "pulseShot",
  "teslaZap",
  "droneHit",
  "enemyHit",
  "enemyDeath",
  "playerHurt",
  "dash",
  "gemPickup",
  "scrapPickup",
  "nanorepair",
  "levelUp",
  "cardPick",
  "chestOpen",
  "eventLightning",
  "eventOutage",
  "eventGravity",
  "lightningStrike",
  "eliteSpawn",
  "miniBossArrive",
  "bigBossArrive",
  "sniperCharge",
  "victory",
  "gameOver",
];
