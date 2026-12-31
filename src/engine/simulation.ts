import {
  ARENA,
  CHASSIS,
  CONTACT_SEPARATION,
  DASH,
  DEFAULT_CHASSIS_ID,
  DEFAULT_DIFFICULTY_TIER,
  DEFAULT_WEAPON_ID,
  ELITE_DAMAGE_MULTIPLIER,
  ELITE_FIRST_SPAWN_MS,
  ELITE_GUARANTEED_SCRAPS,
  ENEMIES,
  GEM_MAGNET_FACTOR,
  GEM_MAGNET_SPEED,
  GEM_PILE_RADIUS_MAX,
  GEM_RADIUS,
  MAX_GEMS,
  MAX_NANOREPAIR_DROPS,
  MAX_SCRAP_DROPS,
  BIG_BOSS_KNOCKBACK_FACTOR,
  BIG_BOSS_PROJECTILE_ARENA_PAD,
  SHOOTER_PROJECTILE_ARENA_PAD,
  BIG_BOSS_SCRAP_PACKETS,
  BIG_BOSS_SCRAPS_PER_PACKET,
  BIG_BOSS_TOAST,
  BIG_BOSS_TOAST_LIFE_MS,
  MINI_BOSS_KNOCKBACK_FACTOR,
  MINI_BOSS_PROJECTILE_ARENA_PAD,
  MINI_BOSS_SCRAP_PACKETS,
  MINI_BOSS_SCRAPS_PER_PACKET,
  MINI_BOSS_TOAST,
  MINI_BOSS_TOAST_LIFE_MS,
  CONTACT_COOLDOWN_MS,
  NANOREPAIR_DROP_CHANCE,
  NANOREPAIR_DROP_COOLDOWN_MS,
  NANOREPAIR_LIFE_MS,
  NANOREPAIR_RADIUS,
  nanorepairHealAmount,
  LOOT_SPREAD_PX,
  NANOREPAIR_DROP_ANGLE,
  SCRAP_DROP_ANGLE,
  SCRAP_PILE_RADIUS_MAX,
  SCRAP_RADIUS,
  scrapDropForEnemy,
  DEV_MINI_BOSS_NEAR_MS,
  DEV_RUN_NEAR_END_MS,
  DEV_RUN_TIME_SKIP_MS,
  RUN_DURATION_MS,
  RUN_TIME_CAP_BUFFER_MS,
  DEMON_SPEED_RATIO,
  SPAWN_DIRECTOR,
  WEAPONS,
  DYNAMIC_EVENT_FIRST_MS,
  CHALLENGE_TERMINAL_FIRST_MS,
  RADIO_TOWER_FIRST_MS,
  getExoskeletonSlotCap,
  xpRequiredForLevel,
  clampDifficultyTier,
  clampSelectedTier,
  enemyScrapMultiplier,
  isBossEnemyId,
  scaledScrapAmount,
} from "../data";
import type { EnemyDef, WeaponDef } from "../data/types";
import { clampEntityToArena, clampPointToArena } from "./arenaClamp";
import { circleHitsSegment, circlesOverlap } from "./collision";
import {
  circleHitsAnyObstacle,
  clipSegmentAgainstObstacles,
  generateObstacles,
  isClearOfObstacles,
  placeClearOfObstacles,
  resolveEntityAgainstObstacles,
} from "./obstacles";
import { nextEntityId } from "./ids";
import type { MoveInput } from "./input";
import { applyLevelUpChoice, rollLevelUpChoices } from "./levelup";
import { distSq, normalize } from "./math";
import { orbitDronePosition } from "./orbit";
import { createRng } from "./rng";
import {
  applyJammerZoneDamage,
  dropJammerZone,
  playerIgnoresDamage,
  playerJammerSlowFactor,
  updateJammerZones,
} from "./jammer";
import {
  isBigBossEnemy,
  isBigBossPlanted,
  livingBigBoss,
  syncBigBossRuntime,
  updateBigBoss,
  updateOrbitalStrikes,
} from "./boss";
import { isMiniBossEnemy, isMiniBossPlanted, syncMiniBossRuntime, updateMiniBoss } from "./miniboss";
import { maybeSpawnBigBoss, maybeSpawnMiniBoss, tickSpawnDirector } from "./spawn";
import {
  isEnergyOutageActive,
  tickDynamicEventClock,
  tickLightningStormPhase,
} from "./events";
import {
  applyGravityToEnemies,
  applyGravityToLoot,
  applyGravityToPlayer,
  applyGravityToProjectile,
} from "./gravity";
import { fleeDirection, noteFleeProgress } from "./flee";
import { tickRadioTowers } from "./radioTower";
import {
  tickActiveChallengeAfterCombat,
  tickChallengeTerminals,
  tryInteractChallenge,
} from "./challengeTerminal";
import { enemyHash, hashedMaxEnemyRadius, maxAliveEnemyRadius } from "./spatial";
import {
  enemyDamageTaken,
  enemyMoveSpeed,
  isRelayEnemy,
  isStationaryEnemy,
  refreshSupportAuras,
} from "./support";
import {
  createCameraShake,
  createPlayerKnock,
  noteEnemyHit,
  notePlayerHit,
  spawnDashRipple,
  spawnDeathShards,
  spawnGemAbsorb,
  spawnLevelUpRing,
  spawnNanorepairFx,
  spawnRunToast,
  spawnScrapAbsorb,
  updateCombatFx,
} from "./fx";
import { queueSfx } from "./sfx";
import type { CreateGameOptions, EnemyState, GameState, WeaponRuntime } from "./types";
import { computeSharedBonuses, createDefaultWeaponMastery } from "../data/mastery";
import { weaponOverclockLevel } from "../data/overclock";
import {
  applySharedBonusesToChassis,
  applySharedBonusesToWeapon,
  cloneChassisMasteryMap,
  cloneWeaponMasteryMap,
  grantKillMasteryXp,
} from "./mastery";
import {
  applyPlayerDamage,
  maybeDropPerk,
  perkFireRateFactor,
  playerWalkSpeed,
  tickActivePerks,
  tickGroundPerks,
  tickPerkDropCooldown,
} from "./perks";
import { settleJackpotPayout, tickJackpot } from "./jackpot";
import { collectGroundScraps } from "./scrapBurst";
import { collectGroundCredits, maybeDropCredit, updateCredits } from "./credits";
import { cloneBossFirstKillCredits, createDefaultBossFirstKillCredits } from "../data/credits";
import {
  clearJokerOnRunEnd,
  invertMoveIfMedoc,
  isDemonEnemy,
  jokerKillScrapFactor,
  jokerKillXpFactor,
  jokerRunXpFactor,
  surpuissanceDamageFactor,
  surpuissanceSizeFactor,
  settleDemonOnVictory,
  tickJoker,
} from "./joker";
import { pulseTravelLifeSeconds } from "./weaponRuntime";
import { applyRunXp } from "./xp";
import {
  applyRunObjectDamageToWeapon,
  spawnInitialChests,
  tryInteractScrapChest,
} from "./chests";

const SEPARATION_QUERY_RADIUS = 48;

export {
  spawnElite,
  spawnEliteNearPlayer,
  spawnEnemy,
  spawnEnemyNearPlayer,
  spawnMiniBoss,
  spawnMiniBossNearPlayer,
  spawnBigBoss,
  spawnBigBossNearPlayer,
} from "./spawn";
export { addDevCredits, collectGroundCredits } from "./credits";
export {
  livingMiniBoss,
  miniBossChargeCorridor,
  miniBossCorridorFromRuntime,
} from "./miniboss";
export { bigBossLaserBeams, livingBigBoss } from "./boss";

function requireDef<T>(table: Record<string, T>, id: string, kind: string): T {
  const def = table[id];
  if (!def) {
    throw new Error(`Unknown ${kind}: ${id}`);
  }
  return def;
}

function capOldest<T>(items: Array<T>, max: number): void {
  if (items.length > max) {
    items.splice(0, items.length - max);
  }
}

function lootPileRadius(baseRadius: number, maxRadius: number, value: number): number {
  const extra = Math.min(maxRadius - baseRadius, Math.log2(1 + Math.max(0, value)) * 0.28);
  return baseRadius + Math.max(0, extra);
}

function mergeOldestLoot<T extends { x: number; y: number; value: number; radius: number }>(
  items: Array<T>,
  max: number,
  baseRadius: number,
  maxRadius: number,
): void {
  while (items.length > max) {
    const extra = items.shift();
    if (!extra) {
      return;
    }
    let target = items[0];
    if (!target) {
      items.push(extra);
      return;
    }
    let bestD2 = distSq(extra.x, extra.y, target.x, target.y);
    for (let i = 1; i < items.length; i += 1) {
      const candidate = items[i];
      if (!candidate) {
        continue;
      }
      const d2 = distSq(extra.x, extra.y, candidate.x, candidate.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        target = candidate;
      }
    }
    target.value += extra.value;
    target.radius = lootPileRadius(baseRadius, maxRadius, target.value);
  }
}

function enemyQueryRadius(extra: number): number {
  return extra + hashedMaxEnemyRadius();
}

function createWeaponRuntime(def: WeaponDef): WeaponRuntime {
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    physical: def.physical,
    damage: def.damage,
    fireRate: def.fireRate,
    cooldownMs: 0,
    projectileSpeed: def.projectileSpeed,
    projectileRadius: def.projectileRadius,
    projectileLifetime: def.projectileLifetime,
    range: def.range,
    extraProjectiles: 0,
    burstIntervalMs: def.burstIntervalMs,
    burstRemaining: 0,
    burstDelayMs: 0,
    pierce: def.pierce,
    bounceCount: def.bounceCount,
    bounceRange: def.bounceRange,
    chainCount: def.chainCount,
    chainLifeMs: def.chainLifeMs,
    droneCount: def.droneCount,
    orbitRadius: def.orbitRadius,
    rotationSpeed: def.rotationSpeed,
    droneRadius: def.droneRadius,
    hitCooldownMs: def.hitCooldownMs,
    knockback: def.knockback,
    orbitAngle: 0,
    hitCooldowns: [],
    color: def.color,
    overclockTier: 0,
  };
}

export function createGame(options: CreateGameOptions = {}): GameState {
  const chassis = requireDef(CHASSIS, options.chassisId ?? DEFAULT_CHASSIS_ID, "chassis");
  const weapon = requireDef(
    WEAPONS,
    options.weaponId ?? chassis.startingWeaponId ?? DEFAULT_WEAPON_ID,
    "weapon",
  );
  const seed = options.seed ?? 1;
  const weaponMastery = cloneWeaponMasteryMap(options.weaponMastery);
  const chassisMastery = cloneChassisMasteryMap(options.chassisMastery);
  const startingWeapon = createWeaponRuntime(weapon);
  const highestUnlockedTier = clampDifficultyTier(
    options.highestUnlockedTier ?? DEFAULT_DIFFICULTY_TIER,
  );
  const tier = clampSelectedTier(options.tier ?? DEFAULT_DIFFICULTY_TIER, highestUnlockedTier);

  const state: GameState = {
    status: "playing",
    timeMs: 0,
    kills: 0,
    scraps: 0,
    credits: 0,
    chestsOpened: 0,
    runObjects: {},
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    pendingLevelUps: 0,
    pendingUpgrades: [],
    upgradeSeq: 0,
    chassisId: chassis.id,
    maxEquippedWeapons: getExoskeletonSlotCap(chassisMastery[chassis.id]?.level ?? 1),
    player: {
      x: 0,
      y: 0,
      hp: chassis.maxHp,
      maxHp: chassis.maxHp,
      moveSpeed: chassis.moveSpeed,
      radius: chassis.radius,
      pickupRadius: chassis.pickupRadius,
      damageReduction: 0,
      hitFlashMs: 0,
      facingX: DASH.defaultDirX,
      facingY: DASH.defaultDirY,
      lastMoveX: DASH.defaultDirX,
      lastMoveY: DASH.defaultDirY,
      dashing: false,
      dashMs: 0,
      dashDirX: DASH.defaultDirX,
      dashDirY: DASH.defaultDirY,
      dashCooldownMs: 0,
      dashCooldownMaxMs: chassis.dashCooldownMs,
      dashTrail: [],
    },
    weapons: [startingWeapon],
    enemies: [],
    projectiles: [],
    gems: [],
    nanorepairs: [],
    scrapDrops: [],
    creditDrops: [],
    perks: [],
    activePerks: [],
    chests: [],
    obstacles: [],
    fx: [],
    toasts: [],
    popups: [],
    shards: [],
    cameraShake: createCameraShake(),
    playerKnock: createPlayerKnock(),
    sfxCues: [],
    chains: [],
    lasers: [],
    jammerZones: [],
    jammerTickMs: 0,
    activeEvent: null,
    nextEventMs: DYNAMIC_EVENT_FIRST_MS,
    lastEventId: null,
    lightningStrikes: [],
    nextLightningStrikeMs: 0,
    gravityWells: [],
    radioTowers: [],
    nextRadioTowerMs: RADIO_TOWER_FIRST_MS,
    radioTowerHudMs: 0,
    challengeTerminals: [],
    nextChallengeTerminalMs: CHALLENGE_TERMINAL_FIRST_MS,
    activeChallenge: null,
    lastChallengeId: null,
    forcedChallengeId: null,
    ephemeralChest: null,
    challengeBanner: null,
    challengeBannerMs: 0,
    jackpotRoll: null,
    jackpotCoins: [],
    jackpotBanner: null,
    jackpotBannerMs: 0,
    forcedJackpotTier: null,
    activeJokers: [],
    jokerBanner: null,
    jokerBannerDetail: null,
    jokerBannerMs: 0,
    jokerBannerQueue: [],
    forcedJokerOutcome: null,
    devJokerOutcome: null,
    spawnBudget: SPAWN_DIRECTOR.startingBudget,
    specialistBudget: SPAWN_DIRECTOR.startingSpecialistBudget,
    pendingSpawnId: null,
    massWaitSpawned: false,
    nextFormationMs: SPAWN_DIRECTOR.formationFirstMs,
    formationCount: 0,
    nextEliteMs: ELITE_FIRST_SPAWN_MS,
    eliteCount: 0,
    miniBossSpawned: false,
    miniBoss: null,
    bigBossSpawned: false,
    bigBoss: null,
    orbitalStrikes: [],
    nanorepairDropCooldownMs: 0,
    perkDropCooldownMs: 0,
    playerStruckThisTick: false,
    devPerkCycleId: null,
    nextId: 1,
    autoSpawn: options.autoSpawn ?? true,
    invincible: false,
    rng: createRng(seed),
    weaponMastery,
    masteryAtRunStart: cloneWeaponMasteryMap(weaponMastery),
    masteryXpGained: {},
    overclockXpGained: {},
    chassisMastery,
    chassisMasteryAtRunStart: cloneChassisMasteryMap(chassisMastery),
    chassisMasteryXpGained: 0,
    sharedBonuses: computeSharedBonuses(weaponMastery, chassisMastery),
    runXpFactor: 1,
    tier,
    highestUnlockedTier,
    bossFirstKillCredits: cloneBossFirstKillCredits(
      options.bossFirstKillCredits ?? createDefaultBossFirstKillCredits(),
    ),
    runBossFirstKillClaimed: { miniBoss: false, bigBoss: false },
  };

  applySharedBonusesToChassis(state, state.sharedBonuses);
  applySharedBonusesToWeapon(
    startingWeapon,
    state.sharedBonuses,
    state.weaponMastery[startingWeapon.id]?.level ?? 1,
    weaponOverclockLevel(state.weaponMastery[startingWeapon.id] ?? createDefaultWeaponMastery()),
  );
  state.obstacles = generateObstacles(state);
  spawnInitialChests(state);
  return state;
}

export function isRunEnded(status: GameState["status"]): boolean {
  return status === "gameover" || status === "victory";
}

export function isRunFrozen(status: GameState["status"]): boolean {
  return status === "levelup" || status === "paused" || status === "victory" || status === "gameover";
}

export function togglePause(state: GameState): boolean {
  if (state.status === "playing") {
    state.status = "paused";
    return true;
  }
  if (state.status === "paused") {
    state.status = "playing";
    return true;
  }
  return false;
}

function resetCameraShake(state: GameState): void {
  state.cameraShake.remainingMs = 0;
  state.cameraShake.amplitude = 0;
  state.playerKnock.remainingMs = 0;
  state.playerKnock.amplitude = 0;
}

function finalizeRunEnd(state: GameState): void {
  settleJackpotPayout(state);
  collectGroundScraps(state);
  collectGroundCredits(state);
  clearJokerOnRunEnd(state);
}

function completeVictory(state: GameState): void {
  settleDemonOnVictory(state);
  finalizeRunEnd(state);
  state.status = "victory";
  queueSfx(state, "victory");
  resetCameraShake(state);
}

function maybeCompleteBigBossVictory(state: GameState): void {
  if (state.status !== "playing" && state.status !== "levelup") {
    return;
  }
  if (state.player.hp <= 0) {
    return;
  }
  if (!state.bigBossSpawned || livingBigBoss(state)) {
    return;
  }
  completeVictory(state);
}

function canAdjustRunTime(state: GameState): boolean {
  return state.status === "playing" || state.status === "paused";
}

export function skipRunTime(state: GameState, deltaMs = DEV_RUN_TIME_SKIP_MS): boolean {
  if (!canAdjustRunTime(state)) {
    return false;
  }

  const capMs = RUN_DURATION_MS - RUN_TIME_CAP_BUFFER_MS;
  if (state.timeMs >= capMs) {
    if (state.player.hp <= 0) {
      state.timeMs = Math.min(state.timeMs, RUN_DURATION_MS);
      state.status = "gameover";
      finalizeRunEnd(state);
      queueSfx(state, "gameOver");
      resetCameraShake(state);
      return true;
    }
    state.timeMs = Math.max(state.timeMs, RUN_DURATION_MS);
    maybeSpawnBigBoss(state);
    maybeCompleteBigBossVictory(state);
    return true;
  }

  state.timeMs = Math.min(state.timeMs + Math.max(0, deltaMs), capMs);
  return true;
}

export function jumpRunTimeToNearEnd(state: GameState): boolean {
  if (!canAdjustRunTime(state)) {
    return false;
  }
  state.timeMs = DEV_RUN_NEAR_END_MS;
  return true;
}

export function jumpRunTimeToMiniBossNear(state: GameState): boolean {
  if (!canAdjustRunTime(state)) {
    return false;
  }
  state.timeMs = DEV_MINI_BOSS_NEAR_MS;
  return true;
}

function resolveRunClock(state: GameState): void {
  if (state.status === "victory") {
    finalizeRunEnd(state);
    return;
  }
  if (state.player.hp <= 0 || state.status === "gameover") {
    state.status = "gameover";
    finalizeRunEnd(state);
    queueSfx(state, "gameOver");
    resetCameraShake(state);
    return;
  }

  if (state.timeMs + 0.5 >= RUN_DURATION_MS) {
    if (state.timeMs < RUN_DURATION_MS) {
      state.timeMs = RUN_DURATION_MS;
    }
    maybeSpawnBigBoss(state);
  }

  maybeCompleteBigBossVictory(state);
}

function haltIfRunStopped(state: GameState): boolean {
  if (state.status === "playing") {
    return false;
  }
  finalizeRunEnd(state);
  resolveRunClock(state);
  return true;
}

export function resolveDashDirection(
  input: MoveInput,
  lastMoveX: number,
  lastMoveY: number,
): { x: number; y: number } {
  const current = normalize(input.x, input.y);
  if (current.x !== 0 || current.y !== 0) {
    return current;
  }
  const last = normalize(lastMoveX, lastMoveY);
  if (last.x !== 0 || last.y !== 0) {
    return last;
  }
  return { x: DASH.defaultDirX, y: DASH.defaultDirY };
}

function pushDashTrail(state: GameState): void {
  state.player.dashTrail.push({
    x: state.player.x,
    y: state.player.y,
    lifeMs: DASH.trailLifeMs,
    maxLifeMs: DASH.trailLifeMs,
  });
  if (state.player.dashTrail.length > DASH.trailCount) {
    state.player.dashTrail.shift();
  }
}

function updateDashTrail(state: GameState, dt: number): void {
  const remaining: GameState["player"]["dashTrail"] = [];
  for (const point of state.player.dashTrail) {
    point.lifeMs -= dt * 1000;
    if (point.lifeMs > 0) {
      remaining.push(point);
    }
  }
  state.player.dashTrail = remaining;
}

function tryStartDash(state: GameState, input: MoveInput): void {
  if (!input.dash || state.status !== "playing") {
    return;
  }
  const player = state.player;
  if (player.dashing || player.dashCooldownMs > 0) {
    return;
  }

  const dir = resolveDashDirection(input, player.lastMoveX, player.lastMoveY);
  player.dashing = true;
  player.dashMs = DASH.durationMs;
  player.dashDirX = dir.x;
  player.dashDirY = dir.y;
  player.facingX = dir.x;
  player.facingY = dir.y;
  player.lastMoveX = dir.x;
  player.lastMoveY = dir.y;
  player.dashCooldownMs = player.dashCooldownMaxMs;
  pushDashTrail(state);
  spawnDashRipple(state);
}

function movePlayer(state: GameState, input: MoveInput, dt: number): void {
  const player = state.player;
  const dir = normalize(input.x, input.y);
  if (dir.x !== 0 || dir.y !== 0) {
    player.facingX = dir.x;
    player.facingY = dir.y;
    player.lastMoveX = dir.x;
    player.lastMoveY = dir.y;
  }

  if (player.dashing) {
    player.facingX = player.dashDirX;
    player.facingY = player.dashDirY;
    player.x += player.dashDirX * DASH.speed * dt;
    player.y += player.dashDirY * DASH.speed * dt;
    player.dashMs = Math.max(0, player.dashMs - dt * 1000);
    pushDashTrail(state);
  } else {
    const speed = playerWalkSpeed(state, playerJammerSlowFactor(state));
    player.x += dir.x * speed * dt;
    player.y += dir.y * speed * dt;
  }

  resolveEntityAgainstObstacles(state, player);
  clampEntityToArena(player);
  resolveEntityAgainstObstacles(state, player);
}

function enemyDefOf(enemy: EnemyState): EnemyDef {
  return requireDef(ENEMIES, enemy.defId, "enemy");
}

function comfortBand(dist: number, preferredRange: number, rangeSlack: number): boolean {
  return dist >= preferredRange - rangeSlack && dist <= preferredRange + rangeSlack;
}

function holdPreferredRange(
  state: GameState,
  enemy: EnemyState,
  towardX: number,
  towardY: number,
  dist: number,
  preferredRange: number,
  rangeSlack: number,
  dt: number,
): void {
  const speed = enemyMoveSpeed(state, enemy);
  if (dist > preferredRange + rangeSlack) {
    enemy.x += towardX * speed * dt;
    enemy.y += towardY * speed * dt;
  } else if (dist < preferredRange - rangeSlack) {
    enemy.x -= towardX * speed * dt;
    enemy.y -= towardY * speed * dt;
  }
}

function fireEnemyShot(state: GameState, enemy: EnemyState, def: EnemyDef): void {
  const ranged = def.ranged;
  if (!ranged) {
    return;
  }

  const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
  const heading = dir.x === 0 && dir.y === 0 ? { x: 1, y: 0 } : dir;
  state.projectiles.push({
    id: nextEntityId(state),
    x: enemy.x + heading.x * (enemy.radius + 4),
    y: enemy.y + heading.y * (enemy.radius + 4),
    vx: heading.x * ranged.projectileSpeed,
    vy: heading.y * ranged.projectileSpeed,
    damage:
      ranged.projectileDamage *
      (enemy.isElite ? ELITE_DAMAGE_MULTIPLIER : 1) *
      enemy.damageScale,
    radius: ranged.projectileRadius,
    lifeMs: ranged.projectileLifetime * 1000,
    color: ranged.projectileColor,
    pierceRemaining: 0,
    hitIds: [],
    owner: "enemy",
    overclockTier: 0,
  });
}

function updateKiteEnemy(state: GameState, enemy: EnemyState, def: EnemyDef, dt: number): void {
  const ranged = def.ranged;
  if (!ranged) {
    const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
    const speed = enemyMoveSpeed(state, enemy);
    enemy.x += dir.x * speed * dt;
    enemy.y += dir.y * speed * dt;
    return;
  }

  const dx = state.player.x - enemy.x;
  const dy = state.player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const toward = normalize(dx, dy);

  if (enemy.telegraphMs <= 0) {
    holdPreferredRange(
      state,
      enemy,
      toward.x,
      toward.y,
      dist,
      ranged.preferredRange,
      ranged.rangeSlack,
      dt,
    );
  }

  const dtMs = dt * 1000;
  if (isEnergyOutageActive(state)) {
    enemy.telegraphMs = 0;
    enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
    return;
  }

  if (enemy.telegraphMs > 0) {
    enemy.telegraphMs = Math.max(0, enemy.telegraphMs - dtMs);
    if (enemy.telegraphMs <= 0) {
      fireEnemyShot(state, enemy, def);
      enemy.fireCooldownMs = ranged.fireCooldownMs;
    }
    return;
  }

  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
  if (
    enemy.fireCooldownMs <= 0 &&
    comfortBand(dist, ranged.preferredRange, ranged.rangeSlack) &&
    dist <= ranged.fireRange
  ) {
    enemy.telegraphMs = ranged.telegraphMs;
  }
}

function applyIncomingPlayerHit(state: GameState, damage: number): void {
  const lost = applyPlayerDamage(state, damage);
  if (lost > 0) {
    notePlayerHit(state, lost);
  }
}

function applyLaserHit(state: GameState, damage: number): void {
  if (playerIgnoresDamage(state)) {
    return;
  }

  applyIncomingPlayerHit(state, damage);
  if (state.player.hp <= 0) {
    state.status = "gameover";
  }
}

function fireSniperLaser(state: GameState, enemy: EnemyState, def: EnemyDef): void {
  const laser = def.laser;
  if (!laser) {
    return;
  }

  let dir = normalize(enemy.aimX - enemy.x, enemy.aimY - enemy.y);
  if (dir.x === 0 && dir.y === 0) {
    dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
  }
  if (dir.x === 0 && dir.y === 0) {
    dir = { x: 1, y: 0 };
  }

  const x1 = enemy.x;
  const y1 = enemy.y;
  const rawX2 = enemy.x + dir.x * laser.beamLength;
  const rawY2 = enemy.y + dir.y * laser.beamLength;
  const clipped = clipSegmentAgainstObstacles(
    state.obstacles,
    x1,
    y1,
    rawX2,
    rawY2,
    laser.beamWidth * 0.5,
  );
  const x2 = clipped.x;
  const y2 = clipped.y;
  const lifeMs = Math.max(120, Math.min(160, laser.beamLifeMs));

  state.lasers.push({
    id: nextEntityId(state),
    x1,
    y1,
    x2,
    y2,
    width: laser.beamWidth,
    lifeMs,
    maxLifeMs: lifeMs,
    color: laser.beamColor,
  });

  if (
    circleHitsSegment(
      state.player.x,
      state.player.y,
      state.player.radius,
      x1,
      y1,
      x2,
      y2,
      laser.beamWidth * 0.5,
    )
  ) {
    applyLaserHit(state, laser.beamDamage * enemy.damageScale);
  }
}

function updateSnipeEnemy(state: GameState, enemy: EnemyState, def: EnemyDef, dt: number): void {
  const laser = def.laser;
  if (!laser) {
    const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
    const speed = enemyMoveSpeed(state, enemy);
    enemy.x += dir.x * speed * dt;
    enemy.y += dir.y * speed * dt;
    return;
  }

  const dx = state.player.x - enemy.x;
  const dy = state.player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const toward = normalize(dx, dy);

  if (enemy.telegraphMs <= 0) {
    holdPreferredRange(
      state,
      enemy,
      toward.x,
      toward.y,
      dist,
      laser.preferredRange,
      laser.rangeSlack,
      dt,
    );
    enemy.aimLocked = false;
    enemy.aimX = state.player.x;
    enemy.aimY = state.player.y;
  }

  const dtMs = dt * 1000;
  if (isEnergyOutageActive(state)) {
    enemy.telegraphMs = 0;
    enemy.aimLocked = false;
    enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
    return;
  }

  if (enemy.telegraphMs > 0) {
    enemy.telegraphMs = Math.max(0, enemy.telegraphMs - dtMs);
    if (enemy.telegraphMs > laser.lockMs) {
      enemy.aimLocked = false;
      enemy.aimX = state.player.x;
      enemy.aimY = state.player.y;
    } else {
      enemy.aimLocked = true;
    }
    if (enemy.telegraphMs <= 0) {
      fireSniperLaser(state, enemy, def);
      enemy.fireCooldownMs = laser.fireCooldownMs;
      enemy.aimLocked = false;
    }
    return;
  }

  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
  if (
    enemy.fireCooldownMs <= 0 &&
    comfortBand(dist, laser.preferredRange, laser.rangeSlack) &&
    dist <= laser.fireRange
  ) {
    enemy.telegraphMs = laser.telegraphMs;
    enemy.aimLocked = false;
    enemy.aimX = state.player.x;
    enemy.aimY = state.player.y;
    queueSfx(state, "sniperCharge");
  }
}

function updateJamEnemy(state: GameState, enemy: EnemyState, def: EnemyDef, dt: number): void {
  const zone = def.zone;
  if (!zone) {
    const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
    const speed = enemyMoveSpeed(state, enemy);
    enemy.x += dir.x * speed * dt;
    enemy.y += dir.y * speed * dt;
    return;
  }

  const dx = state.player.x - enemy.x;
  const dy = state.player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const toward = normalize(dx, dy);

  holdPreferredRange(
    state,
    enemy,
    toward.x,
    toward.y,
    dist,
    zone.preferredRange,
    zone.rangeSlack,
    dt,
  );

  const dtMs = dt * 1000;
  enemy.fireCooldownMs = Math.max(0, enemy.fireCooldownMs - dtMs);
  if (
    enemy.fireCooldownMs <= 0 &&
    comfortBand(dist, zone.preferredRange, zone.rangeSlack) &&
    dist <= zone.dropRange
  ) {
    dropJammerZone(state, state.player.x, state.player.y, zone, enemy.damageScale);
    enemy.fireCooldownMs = zone.dropCooldownMs;
  }
}

function moveEnemies(state: GameState, dt: number): void {
  for (const enemy of state.enemies) {
    const def = enemyDefOf(enemy);
    const prevX = enemy.x;
    const prevY = enemy.y;
    if (def.behavior === "kite") {
      updateKiteEnemy(state, enemy, def, dt);
    } else if (def.behavior === "snipe") {
      updateSnipeEnemy(state, enemy, def, dt);
    } else if (def.behavior === "jam") {
      updateJamEnemy(state, enemy, def, dt);
    } else if (def.behavior === "flee") {
      const dir = fleeDirection(state, enemy);
      const speed = enemyMoveSpeed(state, enemy);
      enemy.x += dir.x * speed * dt;
      enemy.y += dir.y * speed * dt;
    } else if (def.behavior === "demon") {
      const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
      const speed = playerWalkSpeed(state, playerJammerSlowFactor(state)) * DEMON_SPEED_RATIO;
      enemy.x += dir.x * speed * dt;
      enemy.y += dir.y * speed * dt;
    } else if (def.behavior !== "support" && def.behavior !== "miniboss" && def.behavior !== "boss") {
      const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
      const speed = enemyMoveSpeed(state, enemy);
      enemy.x += dir.x * speed * dt;
      enemy.y += dir.y * speed * dt;
    }
    resolveEntityAgainstObstacles(state, enemy);
    clampEntityToArena(enemy);
    resolveEntityAgainstObstacles(state, enemy);
    if (def.behavior === "flee") {
      noteFleeProgress(enemy, prevX, prevY, dt);
    }
    enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dt * 1000);
  }

  updateMiniBoss(state, dt);
  updateBigBoss(state, dt);

  refreshSupportAuras(state);
  enemyHash.rebuild(state.enemies);
  const separationRadius = Math.max(
    SEPARATION_QUERY_RADIUS,
    hashedMaxEnemyRadius() * 2 * CONTACT_SEPARATION + 8,
  );
  for (const a of state.enemies) {
    if (a.hp <= 0) {
      continue;
    }
    const neighbors = enemyHash.query(a.x, a.y, separationRadius);
    for (let neighborIndex = 0; neighborIndex < neighbors.length; neighborIndex += 1) {
      const b = neighbors[neighborIndex];
      if (!b || b.id <= a.id || b.hp <= 0) {
        continue;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = (a.radius + b.radius) * CONTACT_SEPARATION;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDist * minDist) {
        const dist = d2 > 1e-8 ? Math.sqrt(d2) : 0;
        const nx = dist > 0 ? dx / dist : 1;
        const ny = dist > 0 ? dy / dist : 0;
        const overlap = minDist - dist;
        const aFixed = isStationaryEnemy(a) || isMiniBossPlanted(state, a) || isBigBossPlanted(state, a);
        const bFixed = isStationaryEnemy(b) || isMiniBossPlanted(state, b) || isBigBossPlanted(state, b);
        if (aFixed && bFixed) {
          continue;
        }
        if (aFixed) {
          b.x += nx * overlap;
          b.y += ny * overlap;
          continue;
        }
        if (bFixed) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          continue;
        }
        const push = overlap * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  for (const enemy of state.enemies) {
    resolveEntityAgainstObstacles(state, enemy);
    clampEntityToArena(enemy);
    resolveEntityAgainstObstacles(state, enemy);
  }
}

function findNearestEnemy(
  state: GameState,
  originX: number,
  originY: number,
  range: number,
  excludeIds?: ReadonlySet<number>,
): EnemyState | null {
  let best: EnemyState | null = null;
  let bestD2 = range * range;
  let bestRelay: EnemyState | null = null;
  let bestRelayD2 = range * range;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      continue;
    }
    if (excludeIds?.has(enemy.id) || isDemonEnemy(enemy)) {
      continue;
    }
    const d2 = distSq(originX, originY, enemy.x, enemy.y);
    if (d2 > range * range) {
      continue;
    }
    if (isRelayEnemy(enemy)) {
      if (d2 <= bestRelayD2) {
        bestRelayD2 = d2;
        bestRelay = enemy;
      }
      continue;
    }
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = enemy;
    }
  }
  return bestRelay ?? best;
}

function pulseShotLifeMs(state: GameState, weapon: WeaponRuntime): number {
  const neededLifeMs =
    pulseTravelLifeSeconds(
      weapon.range,
      weapon.projectileSpeed,
      state.player.radius + 4,
      maxAliveEnemyRadius(state.enemies),
      weapon.projectileRadius * surpuissanceSizeFactor(state),
    ) * 1000;
  return Math.max(weapon.projectileLifetime * 1000, neededLifeMs);
}

function firePulseShot(state: GameState, weapon: WeaponRuntime): boolean {
  const target = findNearestEnemy(state, state.player.x, state.player.y, weapon.range);
  if (!target) {
    return false;
  }

  const dir = normalize(target.x - state.player.x, target.y - state.player.y);
  state.projectiles.push({
    id: nextEntityId(state),
    x: state.player.x + dir.x * (state.player.radius + 4),
    y: state.player.y + dir.y * (state.player.radius + 4),
    vx: dir.x * weapon.projectileSpeed,
    vy: dir.y * weapon.projectileSpeed,
    damage: weapon.damage * surpuissanceDamageFactor(state),
    radius: weapon.projectileRadius * surpuissanceSizeFactor(state),
    lifeMs: pulseShotLifeMs(state, weapon),
    color: weapon.color,
    pierceRemaining: weapon.pierce,
    hitIds: [],
    owner: "player",
    overclockTier: weapon.overclockTier,
  });
  return true;
}

function fireProjectileWeapon(state: GameState, weapon: WeaponRuntime, dt: number): void {
  const dtMs = dt * 1000;
  weapon.cooldownMs = Math.max(0, weapon.cooldownMs - dtMs);

  if (weapon.burstRemaining > 0) {
    weapon.burstDelayMs -= dtMs;
    while (weapon.burstRemaining > 0 && weapon.burstDelayMs <= 0) {
      if (!firePulseShot(state, weapon)) {
        weapon.burstRemaining = 0;
        weapon.burstDelayMs = 0;
        break;
      }
      weapon.burstRemaining -= 1;
      weapon.burstDelayMs += Math.max(1, weapon.burstIntervalMs);
    }
    return;
  }

  if (weapon.cooldownMs > 0) {
    return;
  }

  if (!firePulseShot(state, weapon)) {
    return;
  }

  weapon.burstRemaining = weapon.extraProjectiles;
  weapon.burstDelayMs = weapon.burstRemaining > 0 ? Math.max(1, weapon.burstIntervalMs) : 0;
  weapon.cooldownMs = 1000 / Math.max(0.2, weapon.fireRate * perkFireRateFactor(state));
}

function fireOneChain(
  state: GameState,
  weapon: WeaponRuntime,
  hitIds: Set<number>,
): boolean {
  const first = findNearestEnemy(state, state.player.x, state.player.y, weapon.range, hitIds);
  if (!first) {
    return false;
  }

  const hits: Array<EnemyState> = [first];
  hitIds.add(first.id);
  let current = first;

  for (let bounce = 0; bounce < weapon.bounceCount; bounce += 1) {
    const next = findNearestEnemy(state, current.x, current.y, weapon.bounceRange, hitIds);
    if (!next) {
      break;
    }
    hits.push(next);
    hitIds.add(next.id);
    current = next;
  }

  const points = [{ x: state.player.x, y: state.player.y }];
  for (const enemy of hits) {
    const dealt = enemyDamageTaken(state, enemy, weapon.damage * surpuissanceDamageFactor(state));
    enemy.hp -= dealt;
    noteEnemyHit(state, enemy, dealt);
    points.push({ x: enemy.x, y: enemy.y });
  }

  const lifeMs = Math.max(120, Math.min(180, weapon.chainLifeMs || 150));
  state.chains.push({
    id: nextEntityId(state),
    points,
    lifeMs,
    maxLifeMs: lifeMs,
    color: weapon.color,
    overclockTier: weapon.overclockTier,
  });
  return true;
}

function fireChainWeapon(state: GameState, weapon: WeaponRuntime, dt: number): void {
  weapon.cooldownMs = Math.max(0, weapon.cooldownMs - dt * 1000);
  if (weapon.cooldownMs > 0) {
    return;
  }

  const hitIds = new Set<number>();
  const chainCount = Math.max(1, weapon.chainCount);
  let fired = 0;
  for (let chain = 0; chain < chainCount; chain += 1) {
    if (!fireOneChain(state, weapon, hitIds)) {
      break;
    }
    fired += 1;
  }

  if (fired === 0) {
    return;
  }

  weapon.cooldownMs = 1000 / Math.max(0.2, weapon.fireRate * perkFireRateFactor(state));
}

function fireWeapons(state: GameState, dt: number): void {
  const outage = isEnergyOutageActive(state);
  for (const weapon of state.weapons) {
    if (outage && !weapon.physical) {
      weapon.cooldownMs = Math.max(0, weapon.cooldownMs - dt * 1000);
      weapon.burstRemaining = 0;
      weapon.burstDelayMs = 0;
      continue;
    }
    if (weapon.kind === "chain") {
      fireChainWeapon(state, weapon, dt);
    } else if (weapon.kind === "projectile") {
      fireProjectileWeapon(state, weapon, dt);
    }
  }
}

function tickOrbitCooldowns(weapon: WeaponRuntime, dtMs: number): void {
  const remaining: WeaponRuntime["hitCooldowns"] = [];
  for (const cooldown of weapon.hitCooldowns) {
    cooldown.remainingMs -= dtMs;
    if (cooldown.remainingMs > 0) {
      remaining.push(cooldown);
    }
  }
  weapon.hitCooldowns = remaining;
}

function orbitHitOnCooldown(weapon: WeaponRuntime, droneIndex: number, enemyId: number): boolean {
  return weapon.hitCooldowns.some(
    (cooldown) => cooldown.droneIndex === droneIndex && cooldown.enemyId === enemyId,
  );
}

function applyOrbitKnockback(
  state: GameState,
  enemy: EnemyState,
  droneX: number,
  droneY: number,
  amount: number,
): void {
  if (amount <= 0 || enemy.hp <= 0 || isStationaryEnemy(enemy) || isDemonEnemy(enemy)) {
    return;
  }
  const knockback = isMiniBossEnemy(enemy)
    ? amount * MINI_BOSS_KNOCKBACK_FACTOR
    : isBigBossEnemy(enemy)
      ? amount * BIG_BOSS_KNOCKBACK_FACTOR
      : amount;
  if (knockback <= 0) {
    return;
  }

  let dir = normalize(enemy.x - state.player.x, enemy.y - state.player.y);
  if (dir.x === 0 && dir.y === 0) {
    dir = normalize(enemy.x - droneX, enemy.y - droneY);
  }
  if (dir.x === 0 && dir.y === 0) {
    dir = { x: 1, y: 0 };
  }

  enemy.x += dir.x * knockback;
  enemy.y += dir.y * knockback;
  resolveEntityAgainstObstacles(state, enemy);
  clampEntityToArena(enemy);
  resolveEntityAgainstObstacles(state, enemy);
}

function updateOrbitWeapons(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  for (const weapon of state.weapons) {
    if (weapon.kind !== "orbit") {
      continue;
    }

    const previousAngle = weapon.orbitAngle;
    weapon.orbitAngle += weapon.rotationSpeed * perkFireRateFactor(state) * dt;
    tickOrbitCooldowns(weapon, dtMs);

    const droneCount = Math.max(1, Math.floor(weapon.droneCount));
    const arcTravel = Math.abs(weapon.rotationSpeed * dt) * Math.max(1, weapon.orbitRadius);
    const samples = Math.max(1, Math.ceil(arcTravel / 6));
    enemyHash.rebuild(state.enemies);
    const nearby = enemyHash.query(
      state.player.x,
      state.player.y,
      weapon.orbitRadius + weapon.droneRadius * surpuissanceSizeFactor(state) + hashedMaxEnemyRadius() + arcTravel,
    );

    for (let droneIndex = 0; droneIndex < droneCount; droneIndex += 1) {
      for (let enemyIndex = 0; enemyIndex < nearby.length; enemyIndex += 1) {
        const enemy = nearby[enemyIndex];
        if (!enemy || enemy.hp <= 0 || isDemonEnemy(enemy) || orbitHitOnCooldown(weapon, droneIndex, enemy.id)) {
          continue;
        }

        let hitX = 0;
        let hitY = 0;
        let hit = false;
        for (let sample = 0; sample <= samples; sample += 1) {
          const angle = previousAngle + (weapon.orbitAngle - previousAngle) * (sample / samples);
          const drone = orbitDronePosition(
            state.player.x,
            state.player.y,
            weapon.orbitRadius,
            angle,
            droneIndex,
            droneCount,
          );
          if (
            circlesOverlap(
              drone.x,
              drone.y,
              weapon.droneRadius * surpuissanceSizeFactor(state),
              enemy.x,
              enemy.y,
              enemy.radius,
            )
          ) {
            hit = true;
            hitX = drone.x;
            hitY = drone.y;
            break;
          }
        }

        if (!hit) {
          continue;
        }

        const dealt = enemyDamageTaken(state, enemy, weapon.damage * surpuissanceDamageFactor(state));
        enemy.hp -= dealt;
        noteEnemyHit(state, enemy, dealt);
        applyOrbitKnockback(state, enemy, hitX, hitY, weapon.knockback);
        weapon.hitCooldowns.push({
          droneIndex,
          enemyId: enemy.id,
          remainingMs: Math.max(1, weapon.hitCooldownMs / perkFireRateFactor(state)),
        });
      }
    }
  }

  resolveDeadEnemies(state);
}

function offsetFromGem(
  state: GameState,
  originX: number,
  originY: number,
  itemRadius: number,
  angle: number,
): { x: number; y: number } {
  const place = (heading: number): { x: number; y: number } => {
    const clamped = clampPointToArena(
      originX + Math.cos(heading) * LOOT_SPREAD_PX,
      originY + Math.sin(heading) * LOOT_SPREAD_PX,
      itemRadius,
    );
    return placeClearOfObstacles(state, clamped.x, clamped.y, itemRadius);
  };
  const minSeparation = GEM_RADIUS + itemRadius;
  const candidates = [angle, angle + Math.PI, angle + Math.PI / 2, angle - Math.PI / 2];
  for (const heading of candidates) {
    const point = place(heading);
    if (
      distSq(originX, originY, point.x, point.y) >= minSeparation * minSeparation &&
      isClearOfObstacles(state, point.x, point.y, itemRadius)
    ) {
      return point;
    }
  }
  const origin = clampPointToArena(originX, originY, itemRadius);
  return placeClearOfObstacles(state, origin.x, origin.y, itemRadius);
}

function maybeDropNanorepair(state: GameState, x: number, y: number): void {
  if (state.nanorepairDropCooldownMs > 0) {
    return;
  }
  if (state.rng.next() >= NANOREPAIR_DROP_CHANCE) {
    return;
  }
  const position = offsetFromGem(state, x, y, NANOREPAIR_RADIUS, NANOREPAIR_DROP_ANGLE);
  state.nanorepairs.push({
    id: nextEntityId(state),
    x: position.x,
    y: position.y,
    radius: NANOREPAIR_RADIUS,
    lifeMs: NANOREPAIR_LIFE_MS,
  });
  state.nanorepairDropCooldownMs = NANOREPAIR_DROP_COOLDOWN_MS;
  capOldest(state.nanorepairs, MAX_NANOREPAIR_DROPS);
}

function scrapDropMultiplier(state: GameState, enemy: EnemyState): number {
  return (
    enemyScrapMultiplier(state.tier, state.timeMs, isBossEnemyId(enemy.defId)) * jokerKillScrapFactor(state)
  );
}

function dropScrapPickup(
  state: GameState,
  enemy: EnemyState,
  value: number,
  angle = SCRAP_DROP_ANGLE,
): void {
  const position = offsetFromGem(state, enemy.x, enemy.y, SCRAP_RADIUS, angle);
  state.scrapDrops.push({
    id: nextEntityId(state),
    x: position.x,
    y: position.y,
    value: scaledScrapAmount(value, scrapDropMultiplier(state, enemy)),
    radius: SCRAP_RADIUS,
  });
  mergeOldestLoot(state.scrapDrops, MAX_SCRAP_DROPS, SCRAP_RADIUS, SCRAP_PILE_RADIUS_MAX);
}

function dropMiniBossScraps(state: GameState, enemy: EnemyState): void {
  const packets = Math.max(1, MINI_BOSS_SCRAP_PACKETS);
  for (let i = 0; i < packets; i += 1) {
    const angle = SCRAP_DROP_ANGLE + (i * Math.PI * 2) / packets;
    dropScrapPickup(state, enemy, MINI_BOSS_SCRAPS_PER_PACKET, angle);
  }
}

function dropBigBossScraps(state: GameState, enemy: EnemyState): void {
  const packets = Math.max(1, BIG_BOSS_SCRAP_PACKETS);
  for (let i = 0; i < packets; i += 1) {
    const angle = SCRAP_DROP_ANGLE + (i * Math.PI * 2) / packets;
    dropScrapPickup(state, enemy, BIG_BOSS_SCRAPS_PER_PACKET, angle);
  }
}

function maybeDropScrap(state: GameState, enemy: EnemyState): void {
  if (isMiniBossEnemy(enemy)) {
    dropMiniBossScraps(state, enemy);
    return;
  }
  if (isBigBossEnemy(enemy)) {
    dropBigBossScraps(state, enemy);
    return;
  }
  if (enemy.isElite) {
    dropScrapPickup(state, enemy, ELITE_GUARANTEED_SCRAPS);
    return;
  }
  const drop = scrapDropForEnemy(enemy.defId);
  if (!drop) {
    return;
  }
  if (state.rng.next() >= drop.chance) {
    return;
  }
  dropScrapPickup(state, enemy, drop.amount);
}

function killEnemy(state: GameState, enemy: EnemyState): void {
  state.kills += 1;
  grantKillMasteryXp(state, enemy);
  state.gems.push({
    id: nextEntityId(state),
    x: enemy.x,
    y: enemy.y,
    value: enemy.xp * jokerKillXpFactor(state),
    radius: GEM_RADIUS,
  });
  mergeOldestLoot(state.gems, MAX_GEMS, GEM_RADIUS, GEM_PILE_RADIUS_MAX);
  maybeDropNanorepair(state, enemy.x, enemy.y);
  maybeDropScrap(state, enemy);
  maybeDropCredit(state, enemy);
  maybeDropPerk(state, enemy);
  spawnDeathShards(state, enemy);
  if (isMiniBossEnemy(enemy)) {
    spawnRunToast(state, enemy.x, enemy.y - enemy.radius - 12, MINI_BOSS_TOAST, MINI_BOSS_TOAST_LIFE_MS);
    state.miniBoss = null;
  }
  if (isBigBossEnemy(enemy)) {
    spawnRunToast(state, enemy.x, enemy.y - enemy.radius - 12, BIG_BOSS_TOAST, BIG_BOSS_TOAST_LIFE_MS);
    state.bigBoss = null;
    state.orbitalStrikes = [];
  }
}

function resolveDeadEnemies(state: GameState): void {
  const survivors: Array<EnemyState> = [];
  for (const enemy of state.enemies) {
    if (isDemonEnemy(enemy)) {
      enemy.hp = enemy.maxHp;
      survivors.push(enemy);
      continue;
    }
    if (enemy.hp <= 0) {
      killEnemy(state, enemy);
    } else {
      survivors.push(enemy);
    }
  }
  state.enemies = survivors;
  refreshSupportAuras(state);
  syncMiniBossRuntime(state);
  syncBigBossRuntime(state);
}

function projectileOutOfArena(projectile: GameState["projectiles"][number]): boolean {
  const pad = Math.max(
    SHOOTER_PROJECTILE_ARENA_PAD,
    MINI_BOSS_PROJECTILE_ARENA_PAD,
    BIG_BOSS_PROJECTILE_ARENA_PAD,
  );
  return (
    projectile.x < -ARENA.halfWidth - pad ||
    projectile.x > ARENA.halfWidth + pad ||
    projectile.y < -ARENA.halfHeight - pad ||
    projectile.y > ARENA.halfHeight + pad
  );
}

function applyEnemyProjectileHit(state: GameState, projectile: GameState["projectiles"][number]): boolean {
  if (playerIgnoresDamage(state)) {
    return false;
  }
  if (
    !circlesOverlap(
      projectile.x,
      projectile.y,
      projectile.radius,
      state.player.x,
      state.player.y,
      state.player.radius,
    )
  ) {
    return false;
  }

  applyIncomingPlayerHit(state, projectile.damage);
  if (state.player.hp <= 0) {
    state.status = "gameover";
  }
  return true;
}

function updateProjectiles(state: GameState, dt: number): void {
  const remainingProjectiles: GameState["projectiles"] = [];
  enemyHash.rebuild(state.enemies);

  for (const projectile of state.projectiles) {
    applyGravityToProjectile(state, projectile, dt);
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.lifeMs -= dt * 1000;
    if (projectile.lifeMs <= 0 || projectileOutOfArena(projectile)) {
      continue;
    }
    if (circleHitsAnyObstacle(state.obstacles, projectile.x, projectile.y, projectile.radius)) {
      continue;
    }

    if (projectile.owner === "enemy") {
      if (!applyEnemyProjectileHit(state, projectile)) {
        remainingProjectiles.push(projectile);
      }
      continue;
    }

    let consumed = false;
    const nearby = enemyHash.query(
      projectile.x,
      projectile.y,
      enemyQueryRadius(projectile.radius),
    );
    for (const enemy of nearby) {
      if (enemy.hp <= 0 || isDemonEnemy(enemy) || projectile.hitIds.includes(enemy.id)) {
        continue;
      }
      if (
        circlesOverlap(
          projectile.x,
          projectile.y,
          projectile.radius,
          enemy.x,
          enemy.y,
          enemy.radius,
        )
      ) {
        const dealt = enemyDamageTaken(state, enemy, projectile.damage);
        enemy.hp -= dealt;
        noteEnemyHit(state, enemy, dealt);
        projectile.hitIds.push(enemy.id);
        if (projectile.pierceRemaining > 0) {
          projectile.pierceRemaining -= 1;
        } else {
          consumed = true;
          break;
        }
      }
    }

    if (!consumed) {
      remainingProjectiles.push(projectile);
    }
  }

  state.projectiles = remainingProjectiles;
  resolveDeadEnemies(state);
}

function grantXp(state: GameState, amount: number): void {
  const result = applyRunXp(state.level, state.xp, amount * state.runXpFactor * jokerRunXpFactor(state));
  state.level = result.level;
  state.xp = result.xp;
  state.xpToNext = result.xpToNext;
  if (result.levelsGained > 0) {
    state.pendingLevelUps += result.levelsGained;
  }
}

function updateMagnetLoot<T extends { x: number; y: number; radius: number; lifeMs?: number }>(
  state: GameState,
  items: Array<T>,
  dt: number,
  pickupPad: number,
  onPickup: (item: T) => void,
  expireLifeMs?: number,
  attractByWells = false,
  magnet = true,
): Array<T> {
  const remaining: Array<T> = [];
  const magnetRadius = state.player.pickupRadius * GEM_MAGNET_FACTOR;

  for (const item of items) {
    if (expireLifeMs !== undefined) {
      item.lifeMs = (item.lifeMs ?? expireLifeMs) - dt * 1000;
      if (item.lifeMs <= 0) {
        continue;
      }
    }
    if (magnet && attractByWells) {
      applyGravityToLoot(state, item, dt);
    }
    const d2 = distSq(state.player.x, state.player.y, item.x, item.y);
    if (magnet && d2 <= magnetRadius * magnetRadius) {
      const dir = normalize(state.player.x - item.x, state.player.y - item.y);
      item.x += dir.x * GEM_MAGNET_SPEED * dt;
      item.y += dir.y * GEM_MAGNET_SPEED * dt;
    }

    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        item.x,
        item.y,
        item.radius + pickupPad,
      )
    ) {
      onPickup(item);
      continue;
    }

    remaining.push(item);
  }

  return remaining;
}

function updateGems(state: GameState, dt: number, magnet = true): void {
  state.gems = updateMagnetLoot(
    state,
    state.gems,
    dt,
    4,
    (gem) => {
      grantXp(state, gem.value);
      spawnGemAbsorb(state, gem.x, gem.y);
    },
    undefined,
    true,
    magnet,
  );
  mergeOldestLoot(state.gems, MAX_GEMS, GEM_RADIUS, GEM_PILE_RADIUS_MAX);
}

function updateNanorepairs(state: GameState, dt: number): void {
  state.nanorepairs = updateMagnetLoot(
    state,
    state.nanorepairs,
    dt,
    4,
    () => {
      const heal = nanorepairHealAmount(state.sharedBonuses.nanorepairHeal);
      const before = state.player.hp;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + heal);
      spawnNanorepairFx(state, Math.max(0, state.player.hp - before));
    },
    NANOREPAIR_LIFE_MS,
  );
}

function updateScraps(state: GameState, dt: number, magnet = true): void {
  state.scrapDrops = updateMagnetLoot(
    state,
    state.scrapDrops,
    dt,
    0,
    (scrap) => {
      state.scraps += Math.max(0, Math.floor(scrap.value));
      spawnScrapAbsorb(state, scrap.x, scrap.y);
    },
    undefined,
    true,
    magnet,
  );
  mergeOldestLoot(state.scrapDrops, MAX_SCRAP_DROPS, SCRAP_RADIUS, SCRAP_PILE_RADIUS_MAX);
}

function applyPassiveRegen(state: GameState, dt: number): void {
  if (state.status !== "playing" || state.player.hp <= 0) {
    return;
  }
  const regen = state.sharedBonuses.hpRegenPerSec;
  if (regen <= 0) {
    return;
  }
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + regen * dt);
}

function tickContactCooldowns(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  for (const enemy of state.enemies) {
    enemy.contactCooldownMs = Math.max(0, enemy.contactCooldownMs - dtMs);
  }
}

function applyContactDamage(state: GameState, dt: number): void {
  tickContactCooldowns(state, dt);
  const ignoring = playerIgnoresDamage(state);

  enemyHash.rebuild(state.enemies);
  const nearby = enemyHash.query(
    state.player.x,
    state.player.y,
    enemyQueryRadius(state.player.radius),
  );
  for (const enemy of nearby) {
    if (enemy.hp <= 0 || enemy.contactCooldownMs > 0) {
      continue;
    }
    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        enemy.x,
        enemy.y,
        enemy.radius,
      )
    ) {
      enemy.contactCooldownMs = CONTACT_COOLDOWN_MS;
      if (ignoring || enemy.contactDamage <= 0) {
        continue;
      }
      applyIncomingPlayerHit(state, enemy.contactDamage);
      if (state.player.hp <= 0) {
        state.status = "gameover";
        return;
      }
    }
  }
}

function updateChains(state: GameState, dt: number): void {
  const remaining: GameState["chains"] = [];
  for (const bolt of state.chains) {
    bolt.lifeMs -= dt * 1000;
    if (bolt.lifeMs > 0) {
      remaining.push(bolt);
    }
  }
  state.chains = remaining;
}

function updateLasers(state: GameState, dt: number): void {
  const remaining: GameState["lasers"] = [];
  for (const beam of state.lasers) {
    beam.lifeMs -= dt * 1000;
    if (beam.lifeMs > 0) {
      remaining.push(beam);
    }
  }
  state.lasers = remaining;
}

function openLevelUpIfNeeded(state: GameState): void {
  if (state.status !== "playing" || state.pendingLevelUps <= 0) {
    return;
  }
  state.pendingUpgrades = rollLevelUpChoices(state);
  if (state.pendingUpgrades.length === 0) {
    state.pendingLevelUps = 0;
    return;
  }
  spawnLevelUpRing(state);
  state.status = "levelup";
}

function tryEquipWeapon(state: GameState, weaponId: string): boolean {
  if (state.weapons.length >= state.maxEquippedWeapons) {
    return false;
  }
  if (state.weapons.some((weapon) => weapon.id === weaponId)) {
    return false;
  }
  const def = WEAPONS[weaponId];
  if (!def) {
    return false;
  }
  const runtime = createWeaponRuntime(def);
  const startProgress = state.masteryAtRunStart[runtime.id] ?? createDefaultWeaponMastery();
  applySharedBonusesToWeapon(
    runtime,
    state.sharedBonuses,
    startProgress.level,
    weaponOverclockLevel(startProgress),
  );
  applyRunObjectDamageToWeapon(state, runtime);
  state.weapons.push(runtime);
  return true;
}

export function applyUpgrade(state: GameState, upgradeId: string): boolean {
  if (state.status !== "levelup") {
    return false;
  }
  const offered = state.pendingUpgrades.find((upgrade) => upgrade.id === upgradeId);
  if (!offered) {
    return false;
  }

  if (offered.kind === "weapon") {
    if (!tryEquipWeapon(state, offered.pieceId)) {
      return false;
    }
  } else if (!applyLevelUpChoice(state, offered)) {
    return false;
  }

  state.pendingLevelUps = Math.max(0, state.pendingLevelUps - 1);
  state.pendingUpgrades = [];
  queueSfx(state, "cardPick");
  state.status = "playing";
  openLevelUpIfNeeded(state);
  return true;
}

export function stepGame(state: GameState, input: MoveInput, dt: number): void {
  if (!isRunFrozen(state.status)) {
    updateCombatFx(state, dt);
    updateChains(state, dt);
    updateLasers(state, dt);
    updateJammerZones(state, dt);
    updateDashTrail(state, dt);
  }

  if (state.status !== "playing") {
    return;
  }

  state.timeMs += dt * 1000;
  state.playerStruckThisTick = false;
  state.player.dashCooldownMs = Math.max(0, state.player.dashCooldownMs - dt * 1000);
  state.nanorepairDropCooldownMs = Math.max(0, state.nanorepairDropCooldownMs - dt * 1000);
  tickPerkDropCooldown(state, dt);
  tickActivePerks(state, dt);
  tickJoker(state, dt);
  if (state.player.dashing && state.player.dashMs <= 0) {
    state.player.dashing = false;
  }
  const playInput = invertMoveIfMedoc(state, input);
  tryStartDash(state, playInput);
  movePlayer(state, playInput, dt);
  updateOrbitalStrikes(state, dt);
  if (haltIfRunStopped(state)) {
    return;
  }
  tickDynamicEventClock(state, dt);
  tickRadioTowers(state, dt);
  tickChallengeTerminals(state, dt);
  applyGravityToPlayer(state, dt);
  moveEnemies(state, dt);
  applyGravityToEnemies(state, dt);
  if (haltIfRunStopped(state)) {
    return;
  }
  fireWeapons(state, dt);
  updateOrbitWeapons(state, dt);
  updateProjectiles(state, dt);
  if (haltIfRunStopped(state)) {
    return;
  }
  updateGems(state, dt);
  updateNanorepairs(state, dt);
  updateScraps(state, dt);
  updateCredits(state, dt);
  tickGroundPerks(state, dt);
  tickJackpot(state, dt);
  applyContactDamage(state, dt);
  if (haltIfRunStopped(state)) {
    return;
  }
  if (!tryInteractChallenge(state, Boolean(input.interact))) {
    tryInteractScrapChest(state, Boolean(input.interact));
  }
  applyJammerZoneDamage(state, dt);
  if (haltIfRunStopped(state)) {
    return;
  }
  applyPassiveRegen(state, dt);

  if (tickLightningStormPhase(state, dt)) {
    resolveDeadEnemies(state);
    updateGems(state, dt, false);
    updateScraps(state, dt, false);
    updateCredits(state, dt, false);
  }
  if (haltIfRunStopped(state)) {
    return;
  }

  if (state.autoSpawn) {
    maybeSpawnMiniBoss(state);
  }
  maybeSpawnBigBoss(state);
  if (state.autoSpawn) {
    tickSpawnDirector(state, dt);
    refreshSupportAuras(state);
  }

  tickActiveChallengeAfterCombat(state, dt);
  openLevelUpIfNeeded(state);
  resolveRunClock(state);
}
