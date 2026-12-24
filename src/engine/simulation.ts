import {
  ARENA,
  CHASSIS,
  CONTACT_SEPARATION,
  DASH,
  DEFAULT_CHASSIS_ID,
  DEFAULT_ENEMY_ID,
  DEFAULT_WEAPON_ID,
  ENEMIES,
  GEM_MAGNET_FACTOR,
  GEM_MAGNET_SPEED,
  GEM_RADIUS,
  HIT_FLASH_MS,
  MAX_ENEMIES,
  NANOREPAIR_DROP_CHANCE,
  NANOREPAIR_HEAL,
  NANOREPAIR_RADIUS,
  PLAYER_INVULN_MS,
  UPGRADES,
  UPGRADE_CHOICE_COUNT,
  WEAPONS,
  xpRequiredForLevel,
} from "../data";
import type { UpgradeDef } from "../data/types";
import { circlesOverlap } from "./collision";
import type { MoveInput } from "./input";
import { clamp, distSq, normalize } from "./math";
import { createRng } from "./rng";
import type { CreateGameOptions, EnemyState, GameState } from "./types";
import { applyRunXp } from "./xp";

function requireDef<T>(table: Record<string, T>, id: string, kind: string): T {
  const def = table[id];
  if (!def) {
    throw new Error(`Unknown ${kind}: ${id}`);
  }
  return def;
}

function nextId(state: GameState): number {
  const id = state.nextId;
  state.nextId += 1;
  return id;
}

function addFx(
  state: GameState,
  x: number,
  y: number,
  kind: GameState["fx"][number]["kind"],
  radius: number,
  lifeMs: number,
): void {
  state.fx.push({
    id: nextId(state),
    x,
    y,
    lifeMs,
    maxLifeMs: lifeMs,
    kind,
    radius,
  });
}

export function createGame(options: CreateGameOptions = {}): GameState {
  const chassis = requireDef(CHASSIS, options.chassisId ?? DEFAULT_CHASSIS_ID, "chassis");
  const weapon = requireDef(WEAPONS, options.weaponId ?? DEFAULT_WEAPON_ID, "weapon");
  const seed = options.seed ?? 1;

  return {
    status: "playing",
    timeMs: 0,
    kills: 0,
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    pendingLevelUps: 0,
    pendingUpgrades: [],
    upgradeStacks: {},
    player: {
      x: 0,
      y: 0,
      hp: chassis.maxHp,
      maxHp: chassis.maxHp,
      moveSpeed: chassis.moveSpeed,
      radius: chassis.radius,
      pickupRadius: chassis.pickupRadius,
      invulnMs: 0,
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
      dashCooldownMaxMs: DASH.cooldownMs,
      dashTrail: [],
    },
    weapon: {
      id: weapon.id,
      damage: weapon.damage,
      fireRate: weapon.fireRate,
      cooldownMs: 0,
      projectileSpeed: weapon.projectileSpeed,
      projectileRadius: weapon.projectileRadius,
      projectileLifetime: weapon.projectileLifetime,
      range: weapon.range,
      extraProjectiles: 0,
    },
    enemies: [],
    projectiles: [],
    gems: [],
    nanorepairs: [],
    fx: [],
    spawnCooldownMs: 400,
    nextId: 1,
    autoSpawn: options.autoSpawn ?? true,
    rng: createRng(seed),
  };
}

export function spawnEnemy(state: GameState, defId: string, x: number, y: number): EnemyState {
  const def = requireDef(ENEMIES, defId, "enemy");
  const enemy: EnemyState = {
    id: nextId(state),
    defId: def.id,
    x,
    y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    moveSpeed: def.moveSpeed,
    contactDamage: def.contactDamage,
    radius: def.radius,
    xp: def.xp,
    hitFlashMs: 0,
  };
  state.enemies.push(enemy);
  return enemy;
}

function spawnIntervalMs(timeMs: number): number {
  const t = Math.min(1, timeMs / 180_000);
  return 880 - t * 680;
}

function spawnCount(timeMs: number): number {
  const t = Math.min(1, timeMs / 180_000);
  return 1 + Math.floor(t * 4);
}

function spawnWave(state: GameState): void {
  if (state.enemies.length >= MAX_ENEMIES) {
    return;
  }
  const count = Math.min(spawnCount(state.timeMs), MAX_ENEMIES - state.enemies.length);
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const dist = state.rng.range(420, 560);
    const enemy = spawnEnemy(
      state,
      DEFAULT_ENEMY_ID,
      state.player.x + Math.cos(angle) * dist,
      state.player.y + Math.sin(angle) * dist,
    );
    clampEntityToArena(enemy);
  }
}

function clampEntityToArena(entity: { x: number; y: number; radius: number }): void {
  const maxX = Math.max(0, ARENA.halfWidth - entity.radius);
  const maxY = Math.max(0, ARENA.halfHeight - entity.radius);
  entity.x = clamp(entity.x, -maxX, maxX);
  entity.y = clamp(entity.y, -maxY, maxY);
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
  player.dashCooldownMs = DASH.cooldownMs;
  player.dashCooldownMaxMs = DASH.cooldownMs;
  pushDashTrail(state);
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
    if (player.dashMs <= 0) {
      player.dashing = false;
    }
  } else {
    player.x += dir.x * player.moveSpeed * dt;
    player.y += dir.y * player.moveSpeed * dt;
  }

  clampEntityToArena(player);
}

function moveEnemies(state: GameState, dt: number): void {
  for (const enemy of state.enemies) {
    const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
    enemy.x += dir.x * enemy.moveSpeed * dt;
    enemy.y += dir.y * enemy.moveSpeed * dt;
    clampEntityToArena(enemy);
    enemy.hitFlashMs = Math.max(0, enemy.hitFlashMs - dt * 1000);
  }

  for (let i = 0; i < state.enemies.length; i += 1) {
    const a = state.enemies[i];
    if (!a) {
      continue;
    }
    for (let j = i + 1; j < state.enemies.length; j += 1) {
      const b = state.enemies[j];
      if (!b) {
        continue;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = (a.radius + b.radius) * CONTACT_SEPARATION;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < minDist * minDist) {
        const dist = Math.sqrt(d2);
        const push = ((minDist - dist) / dist) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }

  for (const enemy of state.enemies) {
    clampEntityToArena(enemy);
  }
}

function findNearestEnemy(state: GameState): EnemyState | null {
  let best: EnemyState | null = null;
  let bestD2 = state.weapon.range * state.weapon.range;
  for (const enemy of state.enemies) {
    const d2 = distSq(state.player.x, state.player.y, enemy.x, enemy.y);
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = enemy;
    }
  }
  return best;
}

function fireWeapon(state: GameState, dt: number): void {
  state.weapon.cooldownMs = Math.max(0, state.weapon.cooldownMs - dt * 1000);
  if (state.weapon.cooldownMs > 0) {
    return;
  }

  const target = findNearestEnemy(state);
  if (!target) {
    return;
  }

  const base = normalize(target.x - state.player.x, target.y - state.player.y);
  const shots = 1 + state.weapon.extraProjectiles;
  const spread = shots === 1 ? 0 : 0.18;

  for (let i = 0; i < shots; i += 1) {
    const offset = shots === 1 ? 0 : (i - (shots - 1) / 2) * spread;
    const cos = Math.cos(offset);
    const sin = Math.sin(offset);
    const dirX = base.x * cos - base.y * sin;
    const dirY = base.x * sin + base.y * cos;
    state.projectiles.push({
      id: nextId(state),
      x: state.player.x + dirX * (state.player.radius + 4),
      y: state.player.y + dirY * (state.player.radius + 4),
      vx: dirX * state.weapon.projectileSpeed,
      vy: dirY * state.weapon.projectileSpeed,
      damage: state.weapon.damage,
      radius: state.weapon.projectileRadius,
      lifeMs: state.weapon.projectileLifetime * 1000,
    });
  }

  state.weapon.cooldownMs = 1000 / Math.max(0.2, state.weapon.fireRate);
}

function maybeDropNanorepair(state: GameState, x: number, y: number): void {
  if (state.rng.next() >= NANOREPAIR_DROP_CHANCE) {
    return;
  }
  state.nanorepairs.push({
    id: nextId(state),
    x,
    y,
    heal: NANOREPAIR_HEAL,
    radius: NANOREPAIR_RADIUS,
  });
}

function killEnemy(state: GameState, enemy: EnemyState): void {
  state.kills += 1;
  state.gems.push({
    id: nextId(state),
    x: enemy.x,
    y: enemy.y,
    value: enemy.xp,
    radius: GEM_RADIUS,
  });
  maybeDropNanorepair(state, enemy.x, enemy.y);
  addFx(state, enemy.x, enemy.y, "death", enemy.radius + 10, 280);
}

function updateProjectiles(state: GameState, dt: number): void {
  const remainingProjectiles: GameState["projectiles"] = [];

  for (const projectile of state.projectiles) {
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    projectile.lifeMs -= dt * 1000;
    if (projectile.lifeMs <= 0) {
      continue;
    }

    let hit = false;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) {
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
        enemy.hp -= projectile.damage;
        enemy.hitFlashMs = HIT_FLASH_MS;
        addFx(state, projectile.x, projectile.y, "hit", 8, 120);
        hit = true;
        break;
      }
    }

    if (!hit) {
      remainingProjectiles.push(projectile);
    }
  }

  state.projectiles = remainingProjectiles;

  const survivors: Array<EnemyState> = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      killEnemy(state, enemy);
    } else {
      survivors.push(enemy);
    }
  }
  state.enemies = survivors;
}

function grantXp(state: GameState, amount: number): void {
  const result = applyRunXp(state.level, state.xp, amount);
  state.level = result.level;
  state.xp = result.xp;
  state.xpToNext = result.xpToNext;
  if (result.levelsGained > 0) {
    state.pendingLevelUps += result.levelsGained;
  }
}

function updateGems(state: GameState, dt: number): void {
  const remaining: GameState["gems"] = [];
  const magnetRadius = state.player.pickupRadius * GEM_MAGNET_FACTOR;

  for (const gem of state.gems) {
    const d2 = distSq(state.player.x, state.player.y, gem.x, gem.y);
    if (d2 <= magnetRadius * magnetRadius) {
      const dir = normalize(state.player.x - gem.x, state.player.y - gem.y);
      gem.x += dir.x * GEM_MAGNET_SPEED * dt;
      gem.y += dir.y * GEM_MAGNET_SPEED * dt;
    }

    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        gem.x,
        gem.y,
        gem.radius + 4,
      )
    ) {
      grantXp(state, gem.value);
      addFx(state, gem.x, gem.y, "pickup", 10, 160);
      continue;
    }

    remaining.push(gem);
  }

  state.gems = remaining;
}

function updateNanorepairs(state: GameState, dt: number): void {
  const remaining: GameState["nanorepairs"] = [];
  const magnetRadius = state.player.pickupRadius * GEM_MAGNET_FACTOR;

  for (const pack of state.nanorepairs) {
    const d2 = distSq(state.player.x, state.player.y, pack.x, pack.y);
    if (d2 <= magnetRadius * magnetRadius) {
      const dir = normalize(state.player.x - pack.x, state.player.y - pack.y);
      pack.x += dir.x * GEM_MAGNET_SPEED * dt;
      pack.y += dir.y * GEM_MAGNET_SPEED * dt;
    }

    if (
      circlesOverlap(
        state.player.x,
        state.player.y,
        state.player.radius,
        pack.x,
        pack.y,
        pack.radius + 4,
      )
    ) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + pack.heal);
      addFx(state, pack.x, pack.y, "pickup", 12, 180);
      continue;
    }

    remaining.push(pack);
  }

  state.nanorepairs = remaining;
}

function applyContactDamage(state: GameState, dt: number): void {
  state.player.invulnMs = Math.max(0, state.player.invulnMs - dt * 1000);
  state.player.hitFlashMs = Math.max(0, state.player.hitFlashMs - dt * 1000);
  if (state.player.dashing || state.player.invulnMs > 0) {
    return;
  }

  for (const enemy of state.enemies) {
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
      state.player.hp = Math.max(0, state.player.hp - enemy.contactDamage);
      state.player.invulnMs = PLAYER_INVULN_MS;
      state.player.hitFlashMs = HIT_FLASH_MS + 40;
      addFx(state, state.player.x, state.player.y, "hit", 16, 160);
      if (state.player.hp <= 0) {
        state.status = "gameover";
      }
      return;
    }
  }
}

function updateFx(state: GameState, dt: number): void {
  const remaining: GameState["fx"] = [];
  for (const burst of state.fx) {
    burst.lifeMs -= dt * 1000;
    if (burst.lifeMs > 0) {
      remaining.push(burst);
    }
  }
  state.fx = remaining;
}

function availableUpgrades(state: GameState): Array<UpgradeDef> {
  return UPGRADES.filter((upgrade) => (state.upgradeStacks[upgrade.id] ?? 0) < upgrade.maxStacks);
}

function rollUpgradeChoices(state: GameState): Array<UpgradeDef> {
  const pool = availableUpgrades(state);
  const choices: Array<UpgradeDef> = [];
  const bag = [...pool];

  while (choices.length < UPGRADE_CHOICE_COUNT && bag.length > 0) {
    const index = Math.floor(state.rng.next() * bag.length);
    const picked = bag.splice(index, 1)[0];
    if (picked) {
      choices.push(picked);
    }
  }

  return choices;
}

function openLevelUpIfNeeded(state: GameState): void {
  if (state.status !== "playing" || state.pendingLevelUps <= 0) {
    return;
  }
  state.pendingUpgrades = rollUpgradeChoices(state);
  if (state.pendingUpgrades.length === 0) {
    state.pendingLevelUps = 0;
    return;
  }
  state.status = "levelup";
}

export function applyUpgrade(state: GameState, upgradeId: string): boolean {
  if (state.status !== "levelup") {
    return false;
  }
  const offered = state.pendingUpgrades.find((upgrade) => upgrade.id === upgradeId);
  if (!offered) {
    return false;
  }

  state.upgradeStacks[upgradeId] = (state.upgradeStacks[upgradeId] ?? 0) + 1;

  switch (upgradeId) {
    case "damage-up":
      state.weapon.damage *= 1.2;
      break;
    case "fire-rate":
      state.weapon.fireRate *= 1.15;
      break;
    case "move-speed":
      state.player.moveSpeed *= 1.12;
      break;
    case "max-hp":
      state.player.maxHp += 20;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 20);
      break;
    case "pickup":
      state.player.pickupRadius *= 1.25;
      break;
    case "multishot":
      state.weapon.extraProjectiles += 1;
      break;
    default:
      break;
  }

  state.pendingLevelUps = Math.max(0, state.pendingLevelUps - 1);
  state.pendingUpgrades = [];
  state.status = "playing";
  openLevelUpIfNeeded(state);
  return true;
}

export function stepGame(state: GameState, input: MoveInput, dt: number): void {
  updateFx(state, dt);
  updateDashTrail(state, dt);

  if (state.status !== "playing") {
    return;
  }

  state.timeMs += dt * 1000;
  state.player.dashCooldownMs = Math.max(0, state.player.dashCooldownMs - dt * 1000);
  tryStartDash(state, input);
  movePlayer(state, input, dt);
  moveEnemies(state, dt);
  fireWeapon(state, dt);
  updateProjectiles(state, dt);
  updateGems(state, dt);
  updateNanorepairs(state, dt);
  applyContactDamage(state, dt);

  if (state.autoSpawn && state.status === "playing") {
    state.spawnCooldownMs -= dt * 1000;
    if (state.spawnCooldownMs <= 0) {
      spawnWave(state);
      state.spawnCooldownMs = spawnIntervalMs(state.timeMs);
    }
  }

  if (state.status === "playing") {
    openLevelUpIfNeeded(state);
  }
}
