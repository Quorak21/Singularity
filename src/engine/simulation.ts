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
  MAX_EQUIPPED_WEAPONS,
  NANOREPAIR_DROP_CHANCE,
  NANOREPAIR_HEAL,
  NANOREPAIR_RADIUS,
  PLAYER_INVULN_MS,
  UPGRADES,
  UPGRADE_CHOICE_COUNT,
  WEAPON_EQUIP_OFFERS,
  WEAPONS,
  xpRequiredForLevel,
} from "../data";
import type { UpgradeDef, WeaponDef } from "../data/types";
import { circlesOverlap } from "./collision";
import type { MoveInput } from "./input";
import { clamp, distSq, normalize } from "./math";
import { createRng } from "./rng";
import type { CreateGameOptions, EnemyState, GameState, WeaponRuntime } from "./types";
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

function createWeaponRuntime(def: WeaponDef, stacks: Record<string, number>): WeaponRuntime {
  const damageStacks = stacks["damage-up"] ?? 0;
  const rateStacks = stacks["fire-rate"] ?? 0;
  const multiStacks = stacks["multishot"] ?? 0;
  return {
    id: def.id,
    name: def.name,
    kind: def.kind,
    damage: def.damage * 1.2 ** damageStacks,
    fireRate: def.fireRate * 1.15 ** rateStacks,
    cooldownMs: 0,
    projectileSpeed: def.projectileSpeed,
    projectileRadius: def.projectileRadius,
    projectileLifetime: def.projectileLifetime,
    range: def.range,
    extraProjectiles: multiStacks,
    burstIntervalMs: def.burstIntervalMs,
    burstRemaining: 0,
    burstDelayMs: 0,
    bounceCount: def.bounceCount,
    bounceRange: def.bounceRange,
    chainLifeMs: def.chainLifeMs,
    color: def.color,
  };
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
    weapons: [createWeaponRuntime(weapon, {})],
    enemies: [],
    projectiles: [],
    gems: [],
    nanorepairs: [],
    fx: [],
    chains: [],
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

function findNearestEnemy(
  state: GameState,
  originX: number,
  originY: number,
  range: number,
  excludeIds?: ReadonlySet<number>,
): EnemyState | null {
  let best: EnemyState | null = null;
  let bestD2 = range * range;
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) {
      continue;
    }
    if (excludeIds?.has(enemy.id)) {
      continue;
    }
    const d2 = distSq(originX, originY, enemy.x, enemy.y);
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = enemy;
    }
  }
  return best;
}

function firePulseShot(state: GameState, weapon: WeaponRuntime): boolean {
  const target = findNearestEnemy(state, state.player.x, state.player.y, weapon.range);
  if (!target) {
    return false;
  }

  const dir = normalize(target.x - state.player.x, target.y - state.player.y);
  state.projectiles.push({
    id: nextId(state),
    x: state.player.x + dir.x * (state.player.radius + 4),
    y: state.player.y + dir.y * (state.player.radius + 4),
    vx: dir.x * weapon.projectileSpeed,
    vy: dir.y * weapon.projectileSpeed,
    damage: weapon.damage,
    radius: weapon.projectileRadius,
    lifeMs: weapon.projectileLifetime * 1000,
    color: weapon.color,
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
  weapon.cooldownMs = 1000 / Math.max(0.2, weapon.fireRate);
}

function fireChainWeapon(state: GameState, weapon: WeaponRuntime, dt: number): void {
  weapon.cooldownMs = Math.max(0, weapon.cooldownMs - dt * 1000);
  if (weapon.cooldownMs > 0) {
    return;
  }

  const first = findNearestEnemy(state, state.player.x, state.player.y, weapon.range);
  if (!first) {
    return;
  }

  const hits: Array<EnemyState> = [first];
  const hitIds = new Set<number>([first.id]);
  const bounceLimit = weapon.bounceCount + weapon.extraProjectiles;
  let current = first;

  for (let bounce = 0; bounce < bounceLimit; bounce += 1) {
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
    enemy.hp -= weapon.damage;
    enemy.hitFlashMs = HIT_FLASH_MS;
    addFx(state, enemy.x, enemy.y, "hit", 10, 140);
    points.push({ x: enemy.x, y: enemy.y });
  }

  const lifeMs = Math.max(120, Math.min(180, weapon.chainLifeMs || 150));
  state.chains.push({
    id: nextId(state),
    points,
    lifeMs,
    maxLifeMs: lifeMs,
    color: weapon.color,
  });

  weapon.cooldownMs = 1000 / Math.max(0.2, weapon.fireRate);
}

function fireWeapons(state: GameState, dt: number): void {
  for (const weapon of state.weapons) {
    if (weapon.kind === "chain") {
      fireChainWeapon(state, weapon, dt);
    } else {
      fireProjectileWeapon(state, weapon, dt);
    }
  }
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

function resolveDeadEnemies(state: GameState): void {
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
  resolveDeadEnemies(state);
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

function equippedWeaponIds(state: GameState): Set<string> {
  return new Set(state.weapons.map((weapon) => weapon.id));
}

function availableLevelUpChoices(state: GameState): Array<UpgradeDef> {
  const choices = UPGRADES.filter((upgrade) => (state.upgradeStacks[upgrade.id] ?? 0) < upgrade.maxStacks);
  if (state.weapons.length >= MAX_EQUIPPED_WEAPONS) {
    return choices;
  }

  const equipped = equippedWeaponIds(state);
  for (const offer of WEAPON_EQUIP_OFFERS) {
    if (!equipped.has(offer.weaponId) && (state.upgradeStacks[offer.id] ?? 0) < offer.maxStacks) {
      choices.push(offer);
    }
  }
  return choices;
}

function rollUpgradeChoices(state: GameState): Array<UpgradeDef> {
  const pool = availableLevelUpChoices(state);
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

function applyWeaponUpgrade(state: GameState, upgradeId: string): void {
  for (const weapon of state.weapons) {
    switch (upgradeId) {
      case "damage-up":
        weapon.damage *= 1.2;
        break;
      case "fire-rate":
        weapon.fireRate *= 1.15;
        break;
      case "multishot":
        weapon.extraProjectiles += 1;
        break;
      default:
        break;
    }
  }
}

function tryEquipWeapon(state: GameState, weaponId: string): boolean {
  if (state.weapons.length >= MAX_EQUIPPED_WEAPONS) {
    return false;
  }
  if (state.weapons.some((weapon) => weapon.id === weaponId)) {
    return false;
  }
  const def = WEAPONS[weaponId];
  if (!def) {
    return false;
  }
  state.weapons.push(createWeaponRuntime(def, state.upgradeStacks));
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
    if (!tryEquipWeapon(state, offered.weaponId)) {
      return false;
    }
  }

  state.upgradeStacks[upgradeId] = (state.upgradeStacks[upgradeId] ?? 0) + 1;

  switch (upgradeId) {
    case "damage-up":
    case "fire-rate":
    case "multishot":
      applyWeaponUpgrade(state, upgradeId);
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
  updateChains(state, dt);
  updateDashTrail(state, dt);

  if (state.status !== "playing") {
    return;
  }

  state.timeMs += dt * 1000;
  state.player.dashCooldownMs = Math.max(0, state.player.dashCooldownMs - dt * 1000);
  tryStartDash(state, input);
  movePlayer(state, input, dt);
  moveEnemies(state, dt);
  fireWeapons(state, dt);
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
