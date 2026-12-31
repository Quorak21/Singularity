import {
  CAMERA_SHAKE_DAMAGE_RATIO_CAP,
  CAMERA_SHAKE_MAX_PX,
  CAMERA_SHAKE_MIN_PX,
  CAMERA_SHAKE_MS,
  CAMERA_SHAKE_STEP_MS,
  DAMAGE_POPUP_DRIFT_PX_PER_SEC,
  DAMAGE_POPUP_LIFE_MS,
  DASH_RIPPLE_LIFE_MS,
  DEATH_SHARD_LIFE_MS,
  DEATH_SHARD_MAX,
  DEATH_SHARD_MIN,
  DEATH_SHARD_SPEED,
  ENEMIES,
  EXO_MASTERY_POPUP_LIFE_MS,
  EXO_MASTERY_RING_COLOR,
  EXO_MASTERY_RING_LIFE_MS,
  GEM_ABSORB_LIFE_MS,
  HIT_TINT_MS,
  LEVELUP_RING_LIFE_MS,
  MAX_COMBAT_POPUPS,
  MAX_DEATH_SHARDS,
  MAX_FX_RINGS,
  MAX_RUN_TOASTS,
  NANOREPAIR_COLOR,
  NANOREPAIR_RING_LIFE_MS,
  PLAYER_HIT_KNOCK_MAX_PX,
  PLAYER_HIT_KNOCK_MS,
  PLAYER_HIT_TINT_HOLD_RATIO,
  PLAYER_HIT_TINT_MS,
  PLAYER_HURT_POPUP_LIFE_MS,
  CREDIT_COLOR,
  SCRAP_CHEST_RING_LIFE_MS,
  SCRAP_COLOR,
} from "../data";
import { nextEntityId } from "./ids";
import { queueSfx } from "./sfx";
import type {
  CameraShakeState,
  CombatPopup,
  EnemyState,
  FxKind,
  GameState,
} from "./types";

export function createCameraShake(): CameraShakeState {
  return {
    remainingMs: 0,
    durationMs: CAMERA_SHAKE_MS,
    amplitude: 0,
  };
}

export function createPlayerKnock(): CameraShakeState {
  return {
    remainingMs: 0,
    durationMs: PLAYER_HIT_KNOCK_MS,
    amplitude: 0,
  };
}

export function playerHitShakeAmplitude(damage: number, maxHp: number): number {
  const ratio = maxHp > 0 ? Math.max(0, damage) / maxHp : 0;
  const t = Math.min(1, ratio / CAMERA_SHAKE_DAMAGE_RATIO_CAP);
  return CAMERA_SHAKE_MIN_PX + (CAMERA_SHAKE_MAX_PX - CAMERA_SHAKE_MIN_PX) * t;
}

function smoothstep(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
}

export function playerHitFade(flashMs: number): number {
  if (flashMs <= 0) {
    return 0;
  }
  const remaining = Math.min(1, flashMs / PLAYER_HIT_TINT_MS);
  if (remaining >= PLAYER_HIT_TINT_HOLD_RATIO) {
    return 1;
  }
  return smoothstep(remaining / PLAYER_HIT_TINT_HOLD_RATIO);
}

export function formatFxNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  return `${Math.max(0, Math.round(value))}`;
}

export function formatExoMasteryPopup(): string {
  return "LVL UP";
}

function nextFxId(state: GameState): number {
  return nextEntityId(state);
}

function recycleOrCreate<T>(pool: Array<T>, cap: number, create: () => T): T {
  if (pool.length >= cap) {
    const oldest = pool.shift();
    if (oldest) {
      pool.push(oldest);
      return oldest;
    }
  }
  const created = create();
  pool.push(created);
  return created;
}

function spawnRing(
  state: GameState,
  x: number,
  y: number,
  kind: FxKind,
  radius: number,
  lifeMs: number,
  color: number,
  dirX = 0,
  dirY = 0,
): void {
  const burst = recycleOrCreate(state.fx, MAX_FX_RINGS, () => ({
    id: 0,
    x: 0,
    y: 0,
    lifeMs: 0,
    maxLifeMs: 0,
    kind,
    radius: 0,
    color: 0,
    dirX: 0,
    dirY: 0,
  }));
  burst.id = nextFxId(state);
  burst.x = x;
  burst.y = y;
  burst.lifeMs = lifeMs;
  burst.maxLifeMs = lifeMs;
  burst.kind = kind;
  burst.radius = radius;
  burst.color = color;
  burst.dirX = dirX;
  burst.dirY = dirY;
}

function spawnPopup(
  state: GameState,
  x: number,
  y: number,
  value: number,
  kind: CombatPopup["kind"],
  lifeMs = DAMAGE_POPUP_LIFE_MS,
): void {
  const popup = recycleOrCreate(state.popups, MAX_COMBAT_POPUPS, () => ({
    id: 0,
    x: 0,
    y: 0,
    value: 0,
    lifeMs: 0,
    maxLifeMs: 0,
    kind,
  }));
  popup.id = nextFxId(state);
  popup.x = x;
  popup.y = y - 10;
  popup.value = value;
  popup.lifeMs = lifeMs;
  popup.maxLifeMs = lifeMs;
  popup.kind = kind;
}

export function noteEnemyHit(state: GameState, enemy: EnemyState, damage: number): void {
  enemy.hitFlashMs = HIT_TINT_MS;
  spawnPopup(state, enemy.x, enemy.y - enemy.radius, damage, "damage");
  queueSfx(state, "enemyHit");
}

function spawnOrMergePlayerHurtPopup(state: GameState, damage: number): void {
  const amount = Math.max(0, damage);
  if (amount <= 0) {
    return;
  }
  const existing = state.popups.find((popup) => popup.kind === "hurt" && popup.lifeMs > 90);
  if (existing) {
    existing.value += amount;
    existing.x = state.player.x;
    existing.y = state.player.y - state.player.radius - 10;
    existing.lifeMs = Math.max(existing.lifeMs, PLAYER_HURT_POPUP_LIFE_MS * 0.62);
    return;
  }
  spawnPopup(
    state,
    state.player.x,
    state.player.y - state.player.radius,
    amount,
    "hurt",
    PLAYER_HURT_POPUP_LIFE_MS,
  );
}

export function notePlayerHit(state: GameState, damage: number): void {
  state.player.hitFlashMs = Math.max(state.player.hitFlashMs, PLAYER_HIT_TINT_MS);
  spawnOrMergePlayerHurtPopup(state, damage);
  queueSfx(state, "playerHurt");
  const knock = state.playerKnock;
  const shake = state.cameraShake;
  if (state.player.hp <= 0) {
    knock.remainingMs = 0;
    knock.amplitude = 0;
    shake.remainingMs = 0;
    shake.amplitude = 0;
    return;
  }
  knock.durationMs = PLAYER_HIT_KNOCK_MS;
  knock.amplitude = PLAYER_HIT_KNOCK_MAX_PX;
  if (knock.remainingMs <= 0) {
    knock.remainingMs = PLAYER_HIT_KNOCK_MS;
  }
  const nextAmp = playerHitShakeAmplitude(damage, state.player.maxHp);
  shake.durationMs = CAMERA_SHAKE_MS;
  shake.amplitude = Math.min(CAMERA_SHAKE_MAX_PX, Math.max(shake.amplitude, nextAmp));
  shake.remainingMs = CAMERA_SHAKE_MS;
}

export function spawnDeathShards(state: GameState, enemy: EnemyState): void {
  queueSfx(state, "enemyDeath");
  const color = ENEMIES[enemy.defId]?.color ?? 0xff_4d_6d;
  const count = DEATH_SHARD_MIN + (enemy.id % (DEATH_SHARD_MAX - DEATH_SHARD_MIN + 1));
  for (let i = 0; i < count; i += 1) {
    const shard = recycleOrCreate(state.shards, MAX_DEATH_SHARDS, () => ({
      id: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      lifeMs: 0,
      maxLifeMs: 0,
      color: 0,
      size: 0,
    }));
    const angle = (Math.PI * 2 * i) / count + enemy.id * 0.37;
    const speed = DEATH_SHARD_SPEED * (0.72 + ((enemy.id + i * 3) % 5) * 0.07);
    shard.id = nextFxId(state);
    shard.x = enemy.x;
    shard.y = enemy.y;
    shard.vx = Math.cos(angle) * speed;
    shard.vy = Math.sin(angle) * speed;
    shard.lifeMs = DEATH_SHARD_LIFE_MS;
    shard.maxLifeMs = DEATH_SHARD_LIFE_MS;
    shard.color = color;
    shard.size = 2.4 + (i % 3) * 0.45;
  }
}

export function spawnGemAbsorb(state: GameState, x: number, y: number): void {
  spawnRing(state, x, y, "pickup", 3.5, GEM_ABSORB_LIFE_MS, 0x5d_ff_b0);
}

export function spawnScrapAbsorb(state: GameState, x: number, y: number): void {
  spawnRing(state, x, y, "pickup", 3.5, GEM_ABSORB_LIFE_MS, SCRAP_COLOR);
}

export function spawnCreditAbsorb(state: GameState, x: number, y: number): void {
  spawnRing(state, x, y, "pickup", 3.5, GEM_ABSORB_LIFE_MS, CREDIT_COLOR);
}

export function spawnChestOpenFx(
  state: GameState,
  x: number,
  y: number,
  color: number,
  lifeMs = SCRAP_CHEST_RING_LIFE_MS,
): void {
  spawnRing(state, x, y, "pickup", 10, lifeMs, color);
  queueSfx(state, "chestOpen");
}

export function spawnRunToast(
  state: GameState,
  x: number,
  y: number,
  text: string,
  lifeMs: number,
): void {
  const toast = recycleOrCreate(state.toasts, MAX_RUN_TOASTS, () => ({
    id: 0,
    x: 0,
    y: 0,
    text: "",
    lifeMs: 0,
    maxLifeMs: 0,
  }));
  toast.id = nextFxId(state);
  toast.x = x;
  toast.y = y;
  toast.text = text;
  toast.lifeMs = lifeMs;
  toast.maxLifeMs = lifeMs;
}

export function spawnNanorepairFx(state: GameState, heal: number): void {
  spawnRing(
    state,
    state.player.x,
    state.player.y,
    "nanorepair",
    state.player.radius + 6,
    NANOREPAIR_RING_LIFE_MS,
    NANOREPAIR_COLOR,
  );
  if (heal > 0) {
    spawnPopup(state, state.player.x, state.player.y - state.player.radius, heal, "heal");
  }
}

export function spawnDashRipple(state: GameState): void {
  spawnRing(
    state,
    state.player.x,
    state.player.y,
    "dash",
    state.player.radius + 4,
    DASH_RIPPLE_LIFE_MS,
    0x7a_f0_ff,
    state.player.dashDirX,
    state.player.dashDirY,
  );
  queueSfx(state, "dash");
}

export function spawnLevelUpRing(state: GameState): void {
  spawnRing(
    state,
    state.player.x,
    state.player.y,
    "levelup",
    state.player.radius + 8,
    LEVELUP_RING_LIFE_MS,
    0x3e_e0_ff,
  );
  queueSfx(state, "levelUp");
}

export function spawnExoMasteryLevelFx(state: GameState, level: number): void {
  if (state.status !== "playing") {
    return;
  }
  spawnRing(
    state,
    state.player.x,
    state.player.y,
    "exoMastery",
    state.player.radius + 7,
    EXO_MASTERY_RING_LIFE_MS,
    EXO_MASTERY_RING_COLOR,
  );
  spawnPopup(
    state,
    state.player.x,
    state.player.y - state.player.radius,
    Math.max(1, Math.floor(level)),
    "exo",
    EXO_MASTERY_POPUP_LIFE_MS,
  );
}

export function playerHitKnockOffset(state: GameState): { x: number; y: number } {
  const knock = state.playerKnock;
  if (knock.remainingMs <= 0 || knock.amplitude <= 0) {
    return { x: 0, y: 0 };
  }
  const decay = knock.remainingMs / Math.max(1, knock.durationMs);
  const amp = Math.min(PLAYER_HIT_KNOCK_MAX_PX, knock.amplitude) * decay;
  const x = Math.sin(knock.remainingMs * 0.19) * amp;
  const y = Math.cos(knock.remainingMs * 0.23) * amp * 0.85;
  const mag = Math.hypot(x, y);
  if (mag <= PLAYER_HIT_KNOCK_MAX_PX || mag <= 1e-6) {
    return { x, y };
  }
  const scale = PLAYER_HIT_KNOCK_MAX_PX / mag;
  return { x: x * scale, y: y * scale };
}

function shakeNoise(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43_758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

export function cameraShakeOffset(state: GameState): { x: number; y: number } {
  const shake = state.cameraShake;
  if (shake.remainingMs <= 0 || shake.amplitude <= 0) {
    return { x: 0, y: 0 };
  }
  const duration = Math.max(1, shake.durationMs);
  const t = shake.remainingMs / duration;
  const decay = t * t * (3 - 2 * t);
  const amp = Math.min(CAMERA_SHAKE_MAX_PX, shake.amplitude) * decay;
  const elapsed = Math.max(0, duration - shake.remainingMs);
  const bucket = Math.floor(elapsed / CAMERA_SHAKE_STEP_MS);
  const nx = shakeNoise(bucket * 2 + 1.7);
  const ny = shakeNoise(bucket * 2 + 8.3);
  const mag = Math.hypot(nx, ny);
  if (mag <= 1e-6) {
    return { x: amp, y: 0 };
  }
  const scale = Math.min(CAMERA_SHAKE_MAX_PX, amp) / mag;
  return { x: nx * scale, y: ny * scale };
}

function compactAlive<T extends { lifeMs: number }>(
  pool: Array<T>,
  dt: number,
  onAlive?: (item: T, dt: number) => void,
): void {
  const dtMs = dt * 1000;
  let write = 0;
  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    if (!item) {
      continue;
    }
    item.lifeMs -= dtMs;
    if (item.lifeMs > 0) {
      onAlive?.(item, dt);
      pool[write] = item;
      write += 1;
    }
  }
  pool.length = write;
}

export function updateCombatFx(state: GameState, dt: number): void {
  compactAlive(state.fx, dt, (burst) => {
    if (burst.kind === "exoMastery") {
      burst.x = state.player.x;
      burst.y = state.player.y;
    }
  });
  compactAlive(state.popups, dt, (popup, step) => {
    if (popup.kind === "exo") {
      const age = 1 - popup.lifeMs / Math.max(1, popup.maxLifeMs);
      popup.x = state.player.x;
      popup.y = state.player.y - state.player.radius - 16 - age * 18;
      return;
    }
    if (popup.kind === "hurt") {
      const age = 1 - popup.lifeMs / Math.max(1, popup.maxLifeMs);
      popup.x = state.player.x;
      popup.y = state.player.y - state.player.radius - 12 - age * 16;
      return;
    }
    popup.y -= DAMAGE_POPUP_DRIFT_PX_PER_SEC * step;
  });
  compactAlive(state.toasts, dt, (toast, step) => {
    toast.y -= DAMAGE_POPUP_DRIFT_PX_PER_SEC * 0.7 * step;
  });
  compactAlive(state.shards, dt, (shard, step) => {
    shard.x += shard.vx * step;
    shard.y += shard.vy * step;
  });

  state.player.hitFlashMs = Math.max(0, state.player.hitFlashMs - dt * 1000);

  const knock = state.playerKnock;
  if (knock.remainingMs > 0) {
    knock.remainingMs = Math.max(0, knock.remainingMs - dt * 1000);
    if (knock.remainingMs <= 0) {
      knock.amplitude = 0;
    }
  }

  const shake = state.cameraShake;
  if (shake.remainingMs > 0) {
    shake.remainingMs = Math.max(0, shake.remainingMs - dt * 1000);
    if (shake.remainingMs <= 0) {
      shake.amplitude = 0;
    }
  }
}
