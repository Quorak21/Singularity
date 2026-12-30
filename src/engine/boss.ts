import {
  BIG_BOSS_CHASE_MS,
  BIG_BOSS_LASER_DAMAGE,
  BIG_BOSS_LASER_HIT_COOLDOWN_MS,
  BIG_BOSS_LASER_LENGTH,
  BIG_BOSS_LASER_SPIN_MS,
  BIG_BOSS_LASER_SPIN_RAD,
  BIG_BOSS_LASER_TELEGRAPH_MS,
  BIG_BOSS_LASER_WIDTH,
  BIG_BOSS_ORBITAL_BLAST_MS,
  BIG_BOSS_ORBITAL_DAMAGE,
  BIG_BOSS_ORBITAL_RADIUS,
  BIG_BOSS_ORBITAL_SPREAD,
  BIG_BOSS_ORBITAL_TELEGRAPH_MS,
  BIG_BOSS_PROJECTILE_COLOR,
  BIG_BOSS_PROJECTILE_DAMAGE,
  BIG_BOSS_PROJECTILE_LIFETIME,
  BIG_BOSS_PROJECTILE_RADIUS,
  BIG_BOSS_PROJECTILE_SPEED,
  BIG_BOSS_RECOVER_MS,
  BIG_BOSS_SPIRAL_ANGLE_STEP,
  BIG_BOSS_SPIRAL_INTERVAL_MS,
  BIG_BOSS_SPIRAL_MS,
  bigBossOrbitalCount,
  bigBossPhase2,
  bigBossTempo,
  isBigBossId,
} from "../data";
import { clampEntityToArena, clampPointToArena } from "./arenaClamp";
import { circleHitsSegment, circlesOverlap } from "./collision";
import {
  clipSegmentAgainstObstacles,
  hasClearObstaclePath,
  resolveEntityAgainstObstacles,
} from "./obstacles";
import { notePlayerHit } from "./fx";
import { nextEntityId } from "./ids";
import { playerIgnoresDamage } from "./jammer";
import { incomingPlayerDamage } from "./mastery";
import { normalize } from "./math";
import { isEnergyOutageActive } from "./events";
import { enemyMoveSpeed } from "./support";
import type { BigBossRuntime, EnemyState, GameState, OrbitalStrike } from "./types";

export interface BigBossLaserBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  width: number;
  angle: number;
}

export function isBigBossEnemy(enemy: EnemyState): boolean {
  return isBigBossId(enemy.defId);
}

export function livingBigBoss(state: GameState): EnemyState | null {
  const runtime = state.bigBoss;
  if (runtime) {
    const tracked = state.enemies.find((enemy) => enemy.id === runtime.enemyId && enemy.hp > 0);
    if (tracked) {
      return tracked;
    }
  }
  for (const enemy of state.enemies) {
    if (enemy.hp > 0 && isBigBossEnemy(enemy)) {
      return enemy;
    }
  }
  return null;
}

export function createBigBossRuntime(enemy: EnemyState): BigBossRuntime {
  return {
    enemyId: enemy.id,
    phase: "chase",
    phaseMs: BIG_BOSS_CHASE_MS,
    nextAttack: "laser",
    laserAngle: 0,
    laserHitCooldownMs: 0,
    spiralAngle: 0,
    spiralShotMs: 0,
    phase2: bigBossPhase2(enemy.hp, enemy.maxHp),
  };
}

export function bindBigBossRuntime(state: GameState, enemy: EnemyState): void {
  if (!isBigBossEnemy(enemy)) {
    return;
  }
  state.bigBoss = createBigBossRuntime(enemy);
}

function headingTowardPlayer(state: GameState, enemy: EnemyState): { x: number; y: number } {
  const dir = normalize(state.player.x - enemy.x, state.player.y - enemy.y);
  if (dir.x === 0 && dir.y === 0) {
    return { x: 1, y: 0 };
  }
  return dir;
}

function tempoOf(enemy: EnemyState): number {
  return bigBossTempo(enemy.hp, enemy.maxHp);
}

function scaledMs(baseMs: number, enemy: EnemyState): number {
  return baseMs / tempoOf(enemy);
}

export function bigBossLaserBeams(enemy: EnemyState, angle: number): Array<BigBossLaserBeam> {
  const beams: Array<BigBossLaserBeam> = [];
  for (let i = 0; i < 4; i += 1) {
    const beamAngle = angle + (i * Math.PI) / 2;
    beams.push({
      x1: enemy.x,
      y1: enemy.y,
      x2: enemy.x + Math.cos(beamAngle) * BIG_BOSS_LASER_LENGTH,
      y2: enemy.y + Math.sin(beamAngle) * BIG_BOSS_LASER_LENGTH,
      length: BIG_BOSS_LASER_LENGTH,
      width: BIG_BOSS_LASER_WIDTH,
      angle: beamAngle,
    });
  }
  return beams;
}

function refreshPhase2(enemy: EnemyState, runtime: BigBossRuntime): void {
  runtime.phase2 = bigBossPhase2(enemy.hp, enemy.maxHp);
}

function startChase(runtime: BigBossRuntime, enemy: EnemyState): void {
  runtime.phase = "chase";
  runtime.phaseMs = scaledMs(BIG_BOSS_CHASE_MS, enemy);
}

function startLaserTelegraph(state: GameState, enemy: EnemyState, runtime: BigBossRuntime): void {
  const heading = headingTowardPlayer(state, enemy);
  runtime.phase = "laserTelegraph";
  runtime.phaseMs = scaledMs(BIG_BOSS_LASER_TELEGRAPH_MS, enemy);
  runtime.laserAngle = Math.atan2(heading.y, heading.x);
  runtime.laserHitCooldownMs = 0;
}

function startLaserSpin(runtime: BigBossRuntime, enemy: EnemyState): void {
  runtime.phase = "laserSpin";
  runtime.phaseMs = scaledMs(BIG_BOSS_LASER_SPIN_MS, enemy);
  runtime.laserHitCooldownMs = 0;
}

function startSpiral(runtime: BigBossRuntime, enemy: EnemyState): void {
  runtime.phase = "spiral";
  runtime.phaseMs = scaledMs(BIG_BOSS_SPIRAL_MS, enemy);
  runtime.spiralAngle = runtime.laserAngle;
  runtime.spiralShotMs = 0;
}

function orbitalAnchor(state: GameState): { x: number; y: number } {
  const move = normalize(state.player.lastMoveX, state.player.lastMoveY);
  const lead = 36;
  return {
    x: state.player.x + move.x * lead,
    y: state.player.y + move.y * lead,
  };
}

function placeOrbitalStrikes(state: GameState, enemy: EnemyState): void {
  const count = bigBossOrbitalCount(enemy.hp, enemy.maxHp);
  const anchor = orbitalAnchor(state);
  const telegraphMs = scaledMs(BIG_BOSS_ORBITAL_TELEGRAPH_MS, enemy);
  for (let i = 0; i < count; i += 1) {
    let x = anchor.x;
    let y = anchor.y;
    if (i > 0) {
      const angle = (i - 1) * ((Math.PI * 2) / Math.max(1, count - 1)) + runtimeSeedAngle(state);
      x = anchor.x + Math.cos(angle) * BIG_BOSS_ORBITAL_SPREAD;
      y = anchor.y + Math.sin(angle) * BIG_BOSS_ORBITAL_SPREAD;
    }
    const clamped = clampPointToArena(x, y, BIG_BOSS_ORBITAL_RADIUS);
    const strike: OrbitalStrike = {
      id: nextEntityId(state),
      x: clamped.x,
      y: clamped.y,
      radius: BIG_BOSS_ORBITAL_RADIUS,
      phase: "telegraph",
      remainingMs: telegraphMs,
      telegraphMaxMs: telegraphMs,
      damage: BIG_BOSS_ORBITAL_DAMAGE * enemy.damageScale,
    };
    state.orbitalStrikes.push(strike);
  }
}

function runtimeSeedAngle(state: GameState): number {
  return (state.timeMs / 1000) * 0.35;
}

function startOrbital(state: GameState, enemy: EnemyState, runtime: BigBossRuntime): void {
  runtime.phase = "orbital";
  runtime.phaseMs = scaledMs(BIG_BOSS_ORBITAL_TELEGRAPH_MS, enemy);
  placeOrbitalStrikes(state, enemy);
}

function startRecover(runtime: BigBossRuntime, enemy: EnemyState): void {
  runtime.phase = "recover";
  runtime.phaseMs = scaledMs(BIG_BOSS_RECOVER_MS, enemy);
}

function fireSpiralShot(state: GameState, enemy: EnemyState, angle: number): void {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  state.projectiles.push({
    id: nextEntityId(state),
    x: enemy.x + dirX * (enemy.radius + 4),
    y: enemy.y + dirY * (enemy.radius + 4),
    vx: dirX * BIG_BOSS_PROJECTILE_SPEED,
    vy: dirY * BIG_BOSS_PROJECTILE_SPEED,
    damage: BIG_BOSS_PROJECTILE_DAMAGE * enemy.damageScale,
    radius: BIG_BOSS_PROJECTILE_RADIUS,
    lifeMs: BIG_BOSS_PROJECTILE_LIFETIME * 1000,
    color: BIG_BOSS_PROJECTILE_COLOR,
    pierceRemaining: 0,
    hitIds: [],
    owner: "enemy",
    overclockTier: 0,
  });
}

function applyBossHit(state: GameState, damage: number): void {
  if (playerIgnoresDamage(state)) {
    return;
  }
  const before = state.player.hp;
  state.player.hp = Math.max(0, before - incomingPlayerDamage(state, damage));
  notePlayerHit(state, before - state.player.hp);
  if (state.player.hp <= 0) {
    state.status = "gameover";
  }
}

function applyLaserSpinDamage(state: GameState, enemy: EnemyState, runtime: BigBossRuntime, dtMs: number): void {
  runtime.laserHitCooldownMs = Math.max(0, runtime.laserHitCooldownMs - dtMs);
  if (runtime.laserHitCooldownMs > 0) {
    return;
  }
  const beams = bigBossLaserBeams(enemy, runtime.laserAngle);
  const halfWidth = BIG_BOSS_LASER_WIDTH * 0.5;
  for (const beam of beams) {
    const clipped = clipSegmentAgainstObstacles(
      state.obstacles,
      beam.x1,
      beam.y1,
      beam.x2,
      beam.y2,
      halfWidth,
    );
    if (
      circleHitsSegment(
        state.player.x,
        state.player.y,
        state.player.radius,
        beam.x1,
        beam.y1,
        clipped.x,
        clipped.y,
        halfWidth,
      )
    ) {
      if (playerIgnoresDamage(state)) {
        return;
      }
      applyBossHit(state, BIG_BOSS_LASER_DAMAGE * enemy.damageScale);
      runtime.laserHitCooldownMs = scaledMs(BIG_BOSS_LASER_HIT_COOLDOWN_MS, enemy);
      return;
    }
  }
}

function detonateStrike(state: GameState, strike: OrbitalStrike): void {
  if (
    circlesOverlap(
      state.player.x,
      state.player.y,
      state.player.radius,
      strike.x,
      strike.y,
      strike.radius,
    ) &&
    hasClearObstaclePath(state.obstacles, strike.x, strike.y, state.player.x, state.player.y)
  ) {
    applyBossHit(state, strike.damage);
  }
}

export function updateOrbitalStrikes(state: GameState, dt: number): void {
  const dtMs = dt * 1000;
  const remaining: Array<OrbitalStrike> = [];
  for (const strike of state.orbitalStrikes) {
    strike.remainingMs -= dtMs;
    if (strike.phase === "telegraph" && strike.remainingMs <= 0) {
      detonateStrike(state, strike);
      strike.phase = "blast";
      strike.remainingMs = BIG_BOSS_ORBITAL_BLAST_MS;
      remaining.push(strike);
      continue;
    }
    if (strike.remainingMs > 0) {
      remaining.push(strike);
    }
  }
  state.orbitalStrikes = remaining;
}

function beginNextAttack(state: GameState, enemy: EnemyState, runtime: BigBossRuntime): void {
  if (runtime.nextAttack === "laser") {
    startLaserTelegraph(state, enemy, runtime);
    runtime.nextAttack = "spiral";
    return;
  }
  if (runtime.nextAttack === "spiral") {
    startSpiral(runtime, enemy);
    runtime.nextAttack = "orbital";
    return;
  }
  startOrbital(state, enemy, runtime);
  runtime.nextAttack = "laser";
}

export function isBigBossPlanted(state: GameState, enemy: EnemyState): boolean {
  if (!isBigBossEnemy(enemy) || !state.bigBoss || state.bigBoss.enemyId !== enemy.id) {
    return false;
  }
  const phase = state.bigBoss.phase;
  return phase === "laserTelegraph" || phase === "laserSpin" || phase === "orbital";
}

export function updateBigBoss(state: GameState, dt: number): void {
  const enemy = livingBigBoss(state);
  if (!enemy) {
    state.bigBoss = null;
    return;
  }
  if (!state.bigBoss || state.bigBoss.enemyId !== enemy.id) {
    state.bigBoss = createBigBossRuntime(enemy);
  }
  const runtime = state.bigBoss;
  refreshPhase2(enemy, runtime);
  const dtMs = dt * 1000;
  const tempo = tempoOf(enemy);

  if (runtime.phase === "chase") {
    const dir = headingTowardPlayer(state, enemy);
    const speed = enemyMoveSpeed(state, enemy);
    enemy.x += dir.x * speed * dt;
    enemy.y += dir.y * speed * dt;
    resolveEntityAgainstObstacles(state, enemy);
    clampEntityToArena(enemy);
    resolveEntityAgainstObstacles(state, enemy);
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      beginNextAttack(state, enemy, runtime);
    }
    return;
  }

  if (runtime.phase === "laserTelegraph") {
    if (isEnergyOutageActive(state)) {
      return;
    }
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startLaserSpin(runtime, enemy);
    }
    return;
  }

  if (runtime.phase === "laserSpin") {
    if (isEnergyOutageActive(state)) {
      return;
    }
    const spinMs = Math.max(1, scaledMs(BIG_BOSS_LASER_SPIN_MS, enemy));
    runtime.laserAngle += (BIG_BOSS_LASER_SPIN_RAD / spinMs) * dtMs;
    applyLaserSpinDamage(state, enemy, runtime, dtMs);
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startRecover(runtime, enemy);
    }
    return;
  }

  if (runtime.phase === "spiral") {
    const interval = Math.max(1, BIG_BOSS_SPIRAL_INTERVAL_MS / tempo);
    if (isEnergyOutageActive(state)) {
      runtime.spiralShotMs = Math.max(runtime.spiralShotMs, interval);
    } else {
      runtime.spiralShotMs -= dtMs;
      while (runtime.spiralShotMs <= 0 && runtime.phaseMs > 0) {
        fireSpiralShot(state, enemy, runtime.spiralAngle);
        runtime.spiralAngle += BIG_BOSS_SPIRAL_ANGLE_STEP * tempo;
        runtime.spiralShotMs += interval;
      }
    }
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startRecover(runtime, enemy);
    }
    return;
  }

  if (runtime.phase === "orbital") {
    runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
    if (runtime.phaseMs <= 0) {
      startRecover(runtime, enemy);
    }
    return;
  }

  runtime.phaseMs = Math.max(0, runtime.phaseMs - dtMs);
  if (runtime.phaseMs <= 0) {
    startChase(runtime, enemy);
  }
}

export function syncBigBossRuntime(state: GameState): void {
  const enemy = livingBigBoss(state);
  if (!enemy) {
    state.bigBoss = null;
    if (state.orbitalStrikes.length > 0) {
      state.orbitalStrikes = [];
    }
    return;
  }
  if (!state.bigBoss || state.bigBoss.enemyId !== enemy.id) {
    state.bigBoss = createBigBossRuntime(enemy);
  } else {
    refreshPhase2(enemy, state.bigBoss);
  }
}
