/** Teinte de hit ennemi : assez courte pour rester lisible, sans strobe. */
export const HIT_TINT_MS = 80;

/** Teinte de hit joueur : tenue courte puis fondu, sans clignotement. */
export const PLAYER_HIT_TINT_MS = 150;
export const PLAYER_HIT_TINT_HOLD_RATIO = 0.42;
export const PLAYER_HIT_KNOCK_MS = 140;
export const PLAYER_HIT_KNOCK_MAX_PX = 3.2;
export const PLAYER_HURT_POPUP_LIFE_MS = 520;

/** Shake d'écran léger au hit joueur : vue + HUD, offsets rapides, amplitude plafonnée. */
export const CAMERA_SHAKE_MS = 200;
export const CAMERA_SHAKE_MIN_PX = 4;
export const CAMERA_SHAKE_MAX_PX = 7;
export const CAMERA_SHAKE_DAMAGE_RATIO_CAP = 0.22;
export const CAMERA_SHAKE_STEP_MS = 36;

export const DAMAGE_POPUP_LIFE_MS = 450;
export const DAMAGE_POPUP_DRIFT_PX_PER_SEC = 28;
export const MAX_COMBAT_POPUPS = 48;

export const DEATH_SHARD_LIFE_MS = 180;
export const DEATH_SHARD_MIN = 3;
export const DEATH_SHARD_MAX = 5;
export const DEATH_SHARD_SPEED = 92;
export const MAX_DEATH_SHARDS = 120;

export const MAX_FX_RINGS = 32;
export const GEM_ABSORB_LIFE_MS = 140;
export const NANOREPAIR_RING_LIFE_MS = 280;
export const DASH_RIPPLE_LIFE_MS = 220;
export const LEVELUP_RING_LIFE_MS = 360;
export const EXO_MASTERY_RING_LIFE_MS = 520;
export const EXO_MASTERY_POPUP_LIFE_MS = 1200;
export const EXO_MASTERY_RING_COLOR = 0xff_c1_4a;

export const LOW_HP_RATIO = 0.25;
