import { Application, Container, Graphics, Text } from "pixi.js";
import {
  ARENA,
  CHASSIS,
  OBSTACLE_BEVEL_COLOR,
  OBSTACLE_BODY_COLOR,
  OBSTACLE_FRAME_COLOR,
  OBSTACLE_MARK_AMBER,
  OBSTACLE_MARK_CYAN,
  OBSTACLE_SHADOW_COLOR,
  OBSTACLE_STRIPE_COLOR,
  DEFAULT_CHASSIS_ID,
  ELITE_HP_BAR_BACK,
  ELITE_HP_BAR_FILL,
  ELITE_HP_BAR_HEIGHT,
  ELITE_HP_BAR_WIDTH,
  ELITE_RING_GOLD,
  ELITE_RING_HIGHLIGHT,
  ELITE_RING_MAGENTA,
  ENEMIES,
  HIT_TINT_MS,
  MAX_COMBAT_POPUPS,
  MAX_RUN_TOASTS,
  BIG_BOSS_ACCENT_COLOR,
  BIG_BOSS_CORE_COLOR,
  BIG_BOSS_LASER_ACTIVE_COLOR,
  BIG_BOSS_LASER_TELEGRAPH_COLOR,
  BIG_BOSS_OFFSCREEN_COLOR,
  BIG_BOSS_ORBITAL_BLAST_COLOR,
  BIG_BOSS_ORBITAL_COLOR,
  BIG_BOSS_PHASE2_ACCENT,
  BIG_BOSS_PHASE2_COLOR,
  MINI_BOSS_ACCENT_COLOR,
  MINI_BOSS_CORE_COLOR,
  MINI_BOSS_CORRIDOR_AIM,
  MINI_BOSS_CORRIDOR_LOCK,
  MINI_BOSS_OFFSCREEN_COLOR,
  NANOREPAIR_COLOR,
  NANOREPAIR_CORE_COLOR,
  SCRAP_CHEST_BODY_COLOR,
  SCRAP_CHEST_CORE_COLOR,
  SCRAP_CHEST_CORE_READY_COLOR,
  SCRAP_CHEST_FRAME_COLOR,
  CREDIT_COLOR,
  CREDIT_CORE_COLOR,
  CREDIT_EDGE_COLOR,
  SCRAP_COLOR,
  SCRAP_CORE_COLOR,
  SCRAP_HOLE_COLOR,
  formatScrapChestPrompt,
  getScrapChestCost,
  overclockNeonAccent,
  overclockNeonStyle,
  LIGHTNING_BLAST_MS,
  LIGHTNING_BOLT_COLOR,
  LIGHTNING_BOLT_CORE_COLOR,
  LIGHTNING_FILL_COLOR,
  LIGHTNING_RING_COLOR,
  LIGHTNING_TELEGRAPH_COLOR,
  ENERGY_OUTAGE_AMBIANCE_FADE,
  ENERGY_OUTAGE_BACKGROUND,
  ENERGY_OUTAGE_BORDER_COLOR,
  ENERGY_OUTAGE_GRID_MAJOR,
  ENERGY_OUTAGE_GRID_MINOR,
  GRAVITY_WELL_CORE_COLOR,
  GRAVITY_WELL_RADIUS_COLOR,
  GRAVITY_WELL_RING_COLOR,
  GRAVITY_WELL_RING_MAGENTA,
  GRAVITY_WELL_SPIN_RAD_PER_SEC,
  gravityShiftFade,
  RADIO_TOWER_ARROW_COLOR,
  RADIO_TOWER_DISH_COLOR,
  RADIO_TOWER_FILL_COLOR,
  RADIO_TOWER_FRAME_COLOR,
  RADIO_TOWER_MAST_COLOR,
  RADIO_TOWER_PROGRESS_COLOR,
  RADIO_TOWER_RING_COLOR,
  RADIO_TOWER_TRACK_COLOR,
  radioTowerChargeRatio,
  radioTowerVisualFade,
  CHALLENGE_CHEST_BODY_COLOR,
  CHALLENGE_CHEST_CORE_COLOR,
  CHALLENGE_CHEST_FRAME_COLOR,
  CHALLENGE_GOLDEN_COLOR,
  CHALLENGE_GOLDEN_CORE_COLOR,
  CHALLENGE_MARK_COLOR,
  CHALLENGE_TERMINAL_BODY_COLOR,
  CHALLENGE_TERMINAL_CORE_COLOR,
  CHALLENGE_TERMINAL_FRAME_COLOR,
  DEMON_ACCENT_COLOR,
  DEMON_CORE_COLOR,
  DEMON_ENEMY_ID,
  GOLDEN_MOB_ENEMY_ID,
  challengeTerminalVisualFade,
  formatChallengeInteractPrompt,
  formatEphemeralChestPrompt,
  PERK_SHIELD_BUBBLE_COLOR,
  PERK_SHIELD_BUBBLE_CORE,
  perkDef,
  JACKPOT_AMBER_COLOR,
  JACKPOT_CORE_COLOR,
  JACKPOT_GOLD_COLOR,
  SURPUISSANCE_AURA_COLOR,
  SURPUISSANCE_AURA_CORE,
} from "../data";
import { isJokerOutcomeActive, surpuissanceSizeFactor } from "../engine/joker";
import { perkGroundVisual } from "../engine/perks";
import { jackpotCoinFade, jackpotDisplayFade, jackpotReelOffset, jackpotReelStopped, jackpotReelSymbol } from "../engine/jackpot";
import type { JackpotSymbolId, PerkId } from "../data/perks";
import {
  isPlayerInChallengeTerminalRange,
  isPlayerInEphemeralChestRange,
} from "../engine/challengeTerminal";
import { isPlayerInChestRange } from "../engine/chests";
import { formatExoMasteryPopup, formatFxNumber, playerHitFade, playerHitKnockOffset } from "../engine/fx";
import { bigBossLaserBeams, livingBigBoss } from "../engine/boss";
import { isEnergyOutageActive } from "../engine/events";
import { clipSegmentAgainstObstacles } from "../engine/obstacles";
import { livingMiniBoss, miniBossCorridorFromRuntime } from "../engine/miniboss";
import { orbitDronePosition } from "../engine/orbit";
import {
  chargeCorridorPoints,
  regularPolygonPoints,
  segmentBoundsIntersectView,
  sniperTelegraphBeam,
} from "./geometry";
import { hidePooledLabels } from "./overlayLabels";
import type {
  ChainBolt,
  CombatPopup,
  DeathShard,
  FxBurst,
  GameState,
  GravityWell,
  JammerZone,
  LaserBeam,
  LightningStrike,
  OrbitalStrike,
  ProjectileState,
} from "../engine/types";

export interface GameRenderer {
  draw: (state: GameState | null) => void;
  resize: () => void;
  destroy: () => void;
}

function drawJackpotSymbol(gfx: Graphics, symbol: JackpotSymbolId, x: number, y: number, fade: number): void {
  if (symbol === "scrap") {
    gfx.circle(x, y, 7.2);
    gfx.fill({ color: JACKPOT_AMBER_COLOR, alpha: 0.95 * fade });
    gfx.circle(x, y, 3.2);
    gfx.fill({ color: JACKPOT_CORE_COLOR, alpha: 0.95 * fade });
    return;
  }
  if (symbol === "gear") {
    gfx.circle(x, y, 6.4);
    gfx.stroke({ width: 2.2, color: JACKPOT_CORE_COLOR, alpha: 0.95 * fade });
    gfx.circle(x, y, 2.4);
    gfx.fill({ color: JACKPOT_GOLD_COLOR, alpha: 0.95 * fade });
    return;
  }
  gfx.roundRect(x - 6.2, y - 6.2, 12.4, 12.4, 2);
  gfx.fill({ color: JACKPOT_GOLD_COLOR, alpha: 0.95 * fade });
  gfx.rect(x - 3.4, y - 1.2, 6.8, 2.4);
  gfx.fill({ color: 0x3a_2a_10, alpha: 0.9 * fade });
}

function drawJackpotSlotMachine(gfx: Graphics, state: GameState): void {
  const roll = state.jackpotRoll;
  if (!roll) {
    return;
  }
  const fade = jackpotDisplayFade(roll);
  const cx = state.player.x;
  const cy = state.player.y - state.player.radius - 58;
  gfx.roundRect(cx - 52, cy - 24, 104, 48, 6);
  gfx.fill({ color: 0x2a_1c_08, alpha: 0.88 * fade });
  gfx.roundRect(cx - 52, cy - 24, 104, 48, 6);
  gfx.stroke({ width: 2.2, color: JACKPOT_GOLD_COLOR, alpha: 0.9 * fade });
  for (let i = 0; i < 3; i += 1) {
    const rx = cx - 32 + i * 32;
    gfx.roundRect(rx - 13, cy - 16, 26, 32, 3);
    gfx.fill({ color: 0x14_10_08, alpha: 0.95 * fade });
    gfx.roundRect(rx - 13, cy - 16, 26, 32, 3);
    gfx.stroke({ width: 1.4, color: JACKPOT_AMBER_COLOR, alpha: 0.75 * fade });
    const symbol = jackpotReelSymbol(roll, i);
    const offset = jackpotReelStopped(roll, i) ? 0 : jackpotReelOffset(roll, i) - 18;
    drawJackpotSymbol(gfx, symbol, rx, cy + offset * 0.15, fade);
  }
}

function drawJackpotCoins(gfx: Graphics, state: GameState): void {
  for (const coin of state.jackpotCoins) {
    const fade = jackpotCoinFade(coin.lifeMs, coin.maxLifeMs);
    gfx.circle(coin.x, coin.y + 2, 6.4);
    gfx.fill({ color: JACKPOT_GOLD_COLOR, alpha: 0.22 * fade });
    gfx.circle(coin.x, coin.y, 4.6);
    gfx.fill({ color: JACKPOT_AMBER_COLOR, alpha: 0.95 * fade });
    gfx.circle(coin.x, coin.y, 2);
    gfx.fill({ color: JACKPOT_CORE_COLOR, alpha: 0.95 * fade });
  }
}

function drawPerkGift(
  gfx: Graphics,
  perkId: PerkId,
  x: number,
  y: number,
  radius: number,
  fade: number,
  glow: number,
  ringRatio: number,
  showRing: boolean,
): void {
  const def = perkDef(perkId);
  const size = radius * (0.72 + 0.28 * fade);
  const jackpot = perkId === "jackpot";
  const large = jackpot || perkId === "joker";
  gfx.circle(x, y + 3, size + (large ? 16 : 10));
  gfx.fill({ color: def.color, alpha: (large ? glow + 0.1 : glow) * fade });
  gfx.roundRect(x - size, y - size * 0.78, size * 2, size * 1.62, 5);
  gfx.fill({ color: def.color, alpha: 0.96 * fade });
  gfx.roundRect(x - size, y - size * 0.78, size * 2, size * 1.62, 5);
  gfx.stroke({ width: large ? 2.8 : 2.2, color: def.coreColor, alpha: 0.9 * fade });
  gfx.rect(x - 3.2, y - size * 0.78, 6.4, size * 1.62);
  gfx.fill({ color: def.ribbonColor, alpha: 0.95 * fade });
  gfx.rect(x - size, y - 3.2, size * 2, 6.4);
  gfx.fill({ color: def.ribbonColor, alpha: 0.95 * fade });
  gfx.ellipse(x - 7, y - size * 0.92, 7.5, 4.4);
  gfx.fill({ color: def.ribbonColor, alpha: 0.95 * fade });
  gfx.ellipse(x + 7, y - size * 0.92, 7.5, 4.4);
  gfx.fill({ color: def.ribbonColor, alpha: 0.95 * fade });
  gfx.circle(x, y - size * 0.78, 3.4);
  gfx.fill({ color: def.coreColor, alpha: 0.95 * fade });

  if (perkId === "surchargeMoteur") {
    gfx.moveTo(x - 7, y + 5);
    gfx.lineTo(x, y - 6);
    gfx.lineTo(x + 7, y + 5);
    gfx.stroke({ width: 2.4, color: def.coreColor, alpha: 0.95 * fade });
    gfx.moveTo(x - 7, y + 10);
    gfx.lineTo(x, y - 1);
    gfx.lineTo(x + 7, y + 10);
    gfx.stroke({ width: 2.2, color: def.coreColor, alpha: 0.8 * fade });
  } else if (perkId === "cadenceMax") {
    gfx.circle(x, y + 2, 7.2);
    gfx.stroke({ width: 2.1, color: def.coreColor, alpha: 0.95 * fade });
    gfx.moveTo(x, y + 2);
    gfx.lineTo(x, y - 3.4);
    gfx.moveTo(x, y + 2);
    gfx.lineTo(x + 4.6, y + 4.2);
    gfx.stroke({ width: 2, color: def.coreColor, alpha: 0.95 * fade });
  } else if (perkId === "bouclier") {
    gfx.moveTo(x, y - 7);
    gfx.lineTo(x + 7.5, y - 3);
    gfx.lineTo(x + 6, y + 6);
    gfx.lineTo(x, y + 10);
    gfx.lineTo(x - 6, y + 6);
    gfx.lineTo(x - 7.5, y - 3);
    gfx.closePath();
    gfx.stroke({ width: 2.2, color: def.coreColor, alpha: 0.95 * fade });
  } else if (perkId === "joker") {
    const arcCx = x;
    const arcCy = y - 1.5;
    const arcR = 6.4;
    const arcStart = Math.PI * 1.05;
    gfx.moveTo(arcCx + Math.cos(arcStart) * arcR, arcCy + Math.sin(arcStart) * arcR);
    gfx.arc(arcCx, arcCy, arcR, arcStart, Math.PI * 2.15);
    gfx.stroke({ width: 2.4, color: def.coreColor, alpha: 0.96 * fade });
    gfx.moveTo(x + 5.4, y + 1.2);
    gfx.lineTo(x, y + 5.2);
    gfx.stroke({ width: 2.4, color: def.coreColor, alpha: 0.96 * fade });
    gfx.circle(x, y + 9.2, 1.7);
    gfx.fill({ color: def.coreColor, alpha: 0.96 * fade });
  } else {
    gfx.circle(x, y + 2, 8.4);
    gfx.fill({ color: def.coreColor, alpha: 0.92 * fade });
    gfx.circle(x, y + 2, 5.2);
    gfx.stroke({ width: 1.8, color: def.ribbonColor, alpha: 0.95 * fade });
    gfx.circle(x, y + 2, 2.1);
    gfx.fill({ color: def.ribbonColor, alpha: 0.95 * fade });
  }

  if (showRing) {
    gfx.circle(x, y, size + 12);
    gfx.stroke({ width: 3.2, color: def.coreColor, alpha: 0.22 * fade });
    const start = -Math.PI / 2;
    const end = start + Math.PI * 2 * Math.max(0.02, ringRatio);
    gfx.moveTo(x + Math.cos(start) * (size + 12), y + Math.sin(start) * (size + 12));
    gfx.arc(x, y, size + 12, start, end);
    gfx.stroke({ width: 3.4, color: def.color, alpha: 0.78 * fade });
  }
}

function requireChassis(chassisId = DEFAULT_CHASSIS_ID) {
  const chassis = CHASSIS[chassisId] ?? CHASSIS[DEFAULT_CHASSIS_ID];
  if (!chassis) {
    throw new Error("Missing default chassis data");
  }
  return chassis;
}

function drawDiamond(
  gfx: Graphics,
  x: number,
  y: number,
  radius: number,
): void {
  gfx.moveTo(x, y - radius);
  gfx.lineTo(x + radius, y);
  gfx.lineTo(x, y + radius);
  gfx.lineTo(x - radius, y);
  gfx.closePath();
}

function drawRegularPolygon(
  gfx: Graphics,
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation = -Math.PI / 2,
): void {
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (i * Math.PI * 2) / sides;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) {
      gfx.moveTo(px, py);
    } else {
      gfx.lineTo(px, py);
    }
  }
  gfx.closePath();
}

function drawOctagon(gfx: Graphics, x: number, y: number, radius: number): void {
  drawRegularPolygon(gfx, x, y, radius, 8, -Math.PI / 8);
}

function drawChassisBody(
  gfx: Graphics,
  shape: string,
  x: number,
  y: number,
  radius: number,
): void {
  if (shape === "diamond") {
    drawDiamond(gfx, x, y, radius);
    return;
  }
  if (shape === "octagon") {
    drawOctagon(gfx, x, y, radius);
    return;
  }
  gfx.circle(x, y, radius);
}

function drawJaggedSegment(
  gfx: { moveTo: (x: number, y: number) => void; lineTo: (x: number, y: number) => void },
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  gfx.moveTo(x1, y1);
  if (len <= 1e-6) {
    gfx.lineTo(x2, y2);
    return;
  }
  const nx = -dy / len;
  const ny = dx / len;
  const steps = Math.max(3, Math.min(7, Math.round(len / 28)));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const jitter = (((seed * 17 + i * 31) % 11) - 5) * 1.55;
    gfx.lineTo(x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter);
  }
  gfx.lineTo(x2, y2);
}

function rotatePoint(
  originX: number,
  originY: number,
  localX: number,
  localY: number,
  angle: number,
): { x: number; y: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: originX + localX * cos - localY * sin,
    y: originY + localX * sin + localY * cos,
  };
}

function drawDashedCircle(
  gfx: {
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  x: number,
  y: number,
  radius: number,
  color: number,
  alpha: number,
  width: number,
): void {
  const dashes = 22;
  const sweep = (Math.PI * 2) / dashes;
  const dash = sweep * 0.58;
  for (let i = 0; i < dashes; i += 1) {
    const start = i * sweep;
    const end = start + dash;
    gfx.moveTo(x + Math.cos(start) * radius, y + Math.sin(start) * radius);
    gfx.lineTo(x + Math.cos(end) * radius, y + Math.sin(end) * radius);
    gfx.stroke({ width, color, alpha });
  }
}

function drawGravityWell(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
  },
  well: GravityWell,
  fade: number,
  spin: number,
): void {
  if (!(fade > 0)) {
    return;
  }
  gfx.circle(well.x, well.y, well.radius);
  gfx.fill({ color: GRAVITY_WELL_RADIUS_COLOR, alpha: 0.045 * fade });
  gfx.circle(well.x, well.y, well.radius);
  gfx.stroke({ width: 1.6, color: GRAVITY_WELL_RADIUS_COLOR, alpha: 0.28 * fade });

  const arms = 3;
  const swirlSteps = 18;
  for (let arm = 0; arm < arms; arm += 1) {
    const armOffset = spin * 1.15 + (arm * Math.PI * 2) / arms;
    for (let step = 0; step < swirlSteps; step += 1) {
      const t0 = step / swirlSteps;
      const t1 = (step + 1) / swirlSteps;
      const r0 = well.coreRadius + 10 + t0 * (well.radius * 0.62);
      const r1 = well.coreRadius + 10 + t1 * (well.radius * 0.62);
      const a0 = armOffset + t0 * 2.4;
      const a1 = armOffset + t1 * 2.4;
      gfx.moveTo(well.x + Math.cos(a0) * r0, well.y + Math.sin(a0) * r0);
      gfx.lineTo(well.x + Math.cos(a1) * r1, well.y + Math.sin(a1) * r1);
      gfx.stroke({
        width: 1.35,
        color: arm % 2 === 0 ? GRAVITY_WELL_RING_COLOR : GRAVITY_WELL_RING_MAGENTA,
        alpha: (0.2 - t0 * 0.1) * fade,
      });
    }
  }

  gfx.circle(well.x, well.y, well.coreRadius + 16);
  gfx.fill({ color: GRAVITY_WELL_RING_COLOR, alpha: 0.12 * fade });
  gfx.circle(well.x, well.y, well.coreRadius);
  gfx.fill({ color: GRAVITY_WELL_CORE_COLOR, alpha: 0.88 * fade });
  gfx.circle(well.x, well.y, well.coreRadius);
  gfx.stroke({ width: 2.1, color: GRAVITY_WELL_RING_MAGENTA, alpha: 0.55 * fade });

  const ringRadius = well.coreRadius + 12;
  const segments = 28;
  const sweep = (Math.PI * 2) / segments;
  for (let i = 0; i < segments; i += 1) {
    if (i % 2 === 1) {
      continue;
    }
    const start = spin + i * sweep;
    const end = start + sweep * 0.72;
    gfx.moveTo(well.x + Math.cos(start) * ringRadius, well.y + Math.sin(start) * ringRadius);
    gfx.lineTo(well.x + Math.cos(end) * ringRadius, well.y + Math.sin(end) * ringRadius);
    gfx.stroke({
      width: 2.8,
      color: i % 4 === 0 ? GRAVITY_WELL_RING_COLOR : GRAVITY_WELL_RING_MAGENTA,
      alpha: 0.74 * fade,
    });
  }
}

function drawGravityWellOffscreenArrow(
  gfx: {
    poly: (points: Array<number>) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  wellX: number,
  wellY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  fade: number,
): void {
  const marginX = 30;
  const marginTop = 104;
  const marginBottom = 32;
  const left = camX - viewW / 2 + marginX;
  const right = camX + viewW / 2 - marginX;
  const top = camY - viewH / 2 + marginTop;
  const bottom = camY + viewH / 2 - marginBottom;
  if (wellX >= left && wellX <= right && wellY >= top && wellY <= bottom) {
    return;
  }
  const x = Math.max(left, Math.min(right, wellX));
  const y = Math.max(top, Math.min(bottom, wellY));
  const angle = Math.atan2(wellY - y, wellX - x);
  const size = 9;
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.7,
    y + Math.sin(angle + 2.45) * size * 0.7,
    x + Math.cos(angle - 2.45) * size * 0.7,
    y + Math.sin(angle - 2.45) * size * 0.7,
  ]);
  gfx.fill({ color: GRAVITY_WELL_RING_COLOR, alpha: 0.62 * fade });
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.7,
    y + Math.sin(angle + 2.45) * size * 0.7,
    x + Math.cos(angle - 2.45) * size * 0.7,
    y + Math.sin(angle - 2.45) * size * 0.7,
  ]);
  gfx.stroke({ width: 1.1, color: GRAVITY_WELL_RING_MAGENTA, alpha: 0.48 * fade });
}

function drawRadioTowerOffscreenArrow(
  gfx: {
    poly: (points: Array<number>) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  towerX: number,
  towerY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  fade: number,
): void {
  const marginX = 30;
  const marginTop = 104;
  const marginBottom = 32;
  const left = camX - viewW / 2 + marginX;
  const right = camX + viewW / 2 - marginX;
  const top = camY - viewH / 2 + marginTop;
  const bottom = camY + viewH / 2 - marginBottom;
  if (towerX >= left && towerX <= right && towerY >= top && towerY <= bottom) {
    return;
  }
  const x = Math.max(left, Math.min(right, towerX));
  const y = Math.max(top, Math.min(bottom, towerY));
  const angle = Math.atan2(towerY - y, towerX - x);
  const size = 8;
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.68,
    y + Math.sin(angle + 2.45) * size * 0.68,
    x + Math.cos(angle - 2.45) * size * 0.68,
    y + Math.sin(angle - 2.45) * size * 0.68,
  ]);
  gfx.fill({ color: RADIO_TOWER_ARROW_COLOR, alpha: 0.5 * fade });
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.68,
    y + Math.sin(angle + 2.45) * size * 0.68,
    x + Math.cos(angle - 2.45) * size * 0.68,
    y + Math.sin(angle - 2.45) * size * 0.68,
  ]);
  gfx.stroke({ width: 1, color: RADIO_TOWER_FRAME_COLOR, alpha: 0.38 * fade });
}

function drawChallengeOffscreenArrow(
  gfx: {
    poly: (points: Array<number>) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  targetX: number,
  targetY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  fade: number,
  color: number,
): void {
  const marginX = 30;
  const marginTop = 104;
  const marginBottom = 32;
  const left = camX - viewW / 2 + marginX;
  const right = camX + viewW / 2 - marginX;
  const top = camY - viewH / 2 + marginTop;
  const bottom = camY + viewH / 2 - marginBottom;
  if (targetX >= left && targetX <= right && targetY >= top && targetY <= bottom) {
    return;
  }
  const x = Math.max(left, Math.min(right, targetX));
  const y = Math.max(top, Math.min(bottom, targetY));
  const angle = Math.atan2(targetY - y, targetX - x);
  const size = 8;
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.68,
    y + Math.sin(angle + 2.45) * size * 0.68,
    x + Math.cos(angle - 2.45) * size * 0.68,
    y + Math.sin(angle - 2.45) * size * 0.68,
  ]);
  gfx.fill({ color, alpha: 0.52 * fade });
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.68,
    y + Math.sin(angle + 2.45) * size * 0.68,
    x + Math.cos(angle - 2.45) * size * 0.68,
    y + Math.sin(angle - 2.45) * size * 0.68,
  ]);
  gfx.stroke({ width: 1, color: CHALLENGE_TERMINAL_FRAME_COLOR, alpha: 0.4 * fade });
}

function drawChallengeTerminal(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    rect: (x: number, y: number, w: number, h: number) => void;
    roundRect: (x: number, y: number, w: number, h: number, r: number) => void;
  },
  terminal: {
    x: number;
    y: number;
    bodyRadius: number;
    ageMs: number;
    fadeOutMs: number;
  },
): void {
  const fade = challengeTerminalVisualFade(terminal.ageMs, terminal.fadeOutMs);
  if (fade <= 0) {
    return;
  }
  const body = terminal.bodyRadius;
  gfx.roundRect(terminal.x - body * 0.72, terminal.y - body * 1.15, body * 1.44, body * 1.7, 3);
  gfx.fill({ color: CHALLENGE_TERMINAL_BODY_COLOR, alpha: 0.96 * fade });
  gfx.roundRect(terminal.x - body * 0.72, terminal.y - body * 1.15, body * 1.44, body * 1.7, 3);
  gfx.stroke({ width: 1.8, color: CHALLENGE_TERMINAL_FRAME_COLOR, alpha: 0.9 * fade });
  gfx.rect(terminal.x - body * 0.42, terminal.y - body * 0.72, body * 0.84, body * 0.55);
  gfx.fill({ color: 0x14_10_1c, alpha: 0.94 * fade });
  gfx.circle(terminal.x, terminal.y + body * 0.28, 4.4);
  gfx.fill({ color: CHALLENGE_TERMINAL_CORE_COLOR, alpha: 0.92 * fade });
}

function drawEphemeralChest(
  gfx: {
    roundRect: (x: number, y: number, w: number, h: number, r: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    rect: (x: number, y: number, w: number, h: number) => void;
    circle: (x: number, y: number, radius: number) => void;
  },
  chest: { x: number; y: number; radius: number; fadeOutMs: number },
  ready: boolean,
): void {
  const fade =
    chest.fadeOutMs > 0 ? Math.max(0, Math.min(1, chest.fadeOutMs / 420)) : 1;
  if (fade <= 0) {
    return;
  }
  const half = chest.radius;
  gfx.roundRect(chest.x - half, chest.y - half * 0.78, half * 2, half * 1.56, 3);
  gfx.fill({ color: CHALLENGE_CHEST_BODY_COLOR, alpha: 0.96 * fade });
  gfx.roundRect(chest.x - half, chest.y - half * 0.78, half * 2, half * 1.56, 3);
  gfx.stroke({
    width: ready ? 2.4 : 1.7,
    color: CHALLENGE_CHEST_FRAME_COLOR,
    alpha: (ready ? 0.98 : 0.82) * fade,
  });
  gfx.rect(chest.x - half + 3, chest.y - 2.2, half * 2 - 6, 3.2);
  gfx.fill({ color: CHALLENGE_CHEST_FRAME_COLOR, alpha: 0.7 * fade });
  gfx.circle(chest.x, chest.y + 1, ready ? 5.2 : 4.2);
  gfx.fill({
    color: ready ? CHALLENGE_CHEST_FRAME_COLOR : CHALLENGE_CHEST_CORE_COLOR,
    alpha: (ready ? 0.95 : 0.72) * fade,
  });
}

function drawRadioTower(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    rect: (x: number, y: number, w: number, h: number) => void;
    poly: (points: Array<number>) => void;
  },
  tower: {
    x: number;
    y: number;
    bodyRadius: number;
    chargeRadius: number;
    displayChargeMs: number;
    ageMs: number;
    fadeOutMs: number;
    charging: boolean;
  },
): void {
  const fade = radioTowerVisualFade(tower.ageMs, tower.fadeOutMs);
  if (fade <= 0) {
    return;
  }
  const body = tower.bodyRadius;
  const fading = tower.fadeOutMs > 0;
  const inside = tower.charging && !fading;
  const ratio = fading ? 0 : radioTowerChargeRatio(tower.displayChargeMs);

  gfx.circle(tower.x, tower.y, tower.chargeRadius);
  gfx.fill({ color: RADIO_TOWER_TRACK_COLOR, alpha: 0.42 * fade });
  if (ratio > 0.004) {
    gfx.circle(tower.x, tower.y, Math.max(8, tower.chargeRadius * ratio));
    gfx.fill({
      color: inside ? RADIO_TOWER_PROGRESS_COLOR : RADIO_TOWER_FILL_COLOR,
      alpha: (inside ? 0.34 : 0.22) * fade,
    });
  }
  gfx.circle(tower.x, tower.y, tower.chargeRadius);
  gfx.stroke({
    width: inside ? 4.2 : 2.4,
    color: RADIO_TOWER_RING_COLOR,
    alpha: (inside ? 0.95 : 0.38) * fade,
  });

  gfx.rect(tower.x - 3.2, tower.y - body * 1.85, 6.4, body * 2.15);
  gfx.fill({ color: RADIO_TOWER_MAST_COLOR, alpha: 0.96 * fade });
  gfx.rect(tower.x - body * 0.72, tower.y - body * 0.18, body * 1.44, 4.2);
  gfx.fill({ color: RADIO_TOWER_FRAME_COLOR, alpha: 0.88 * fade });
  gfx.rect(tower.x - body * 0.5, tower.y - body * 0.95, body, 3.2);
  gfx.fill({ color: RADIO_TOWER_FRAME_COLOR, alpha: 0.8 * fade });
  gfx.poly([
    tower.x,
    tower.y - body * 2.15,
    tower.x + 7.5,
    tower.y - body * 1.55,
    tower.x - 7.5,
    tower.y - body * 1.55,
  ]);
  gfx.fill({ color: RADIO_TOWER_DISH_COLOR, alpha: 0.94 * fade });
  gfx.circle(tower.x, tower.y + body * 0.42, 5.2);
  gfx.fill({ color: 0x1a_24_2a, alpha: 0.94 * fade });

  if (!fading) {
    const progressRadius = body + 16;
    gfx.circle(tower.x, tower.y, progressRadius);
    gfx.stroke({ width: 7.2, color: RADIO_TOWER_TRACK_COLOR, alpha: 0.88 * fade });
    gfx.circle(tower.x, tower.y, progressRadius);
    gfx.stroke({ width: 5.4, color: RADIO_TOWER_PROGRESS_COLOR, alpha: 0.28 * fade });
    if (ratio > 0.004) {
      const segments = 36;
      const start = -Math.PI / 2;
      const sweep = Math.PI * 2 * ratio;
      gfx.moveTo(
        tower.x + Math.cos(start) * progressRadius,
        tower.y + Math.sin(start) * progressRadius,
      );
      for (let i = 1; i <= segments; i += 1) {
        const t = start + sweep * (i / segments);
        gfx.lineTo(tower.x + Math.cos(t) * progressRadius, tower.y + Math.sin(t) * progressRadius);
      }
      gfx.stroke({
        width: 6.2,
        color: RADIO_TOWER_PROGRESS_COLOR,
        alpha: 0.98 * fade,
      });
    }
  }
}

function drawJammerZone(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
  },
  zone: JammerZone,
): void {
  if (zone.phase === "telegraph") {
    const t = 1 - zone.remainingMs / Math.max(1, zone.telegraphMaxMs);
    gfx.circle(zone.x, zone.y, zone.radius);
    gfx.fill({ color: zone.color, alpha: 0.04 + 0.08 * t });
    drawDashedCircle(gfx, zone.x, zone.y, zone.radius, zone.color, 0.42 + 0.4 * t, 1.25);
    return;
  }

  gfx.circle(zone.x, zone.y, zone.radius);
  gfx.fill({ color: zone.color, alpha: 0.1 });
  gfx.circle(zone.x, zone.y, zone.radius);
  gfx.stroke({ width: 1.7, color: zone.color, alpha: 0.92 });
}

function chevronPoints(
  x: number,
  y: number,
  radius: number,
  angle: number,
): Array<number> {
  const local = [
    { x: radius * 1.22, y: 0 },
    { x: radius * 0.18, y: -radius * 0.78 },
    { x: -radius * 0.92, y: -radius * 0.62 },
    { x: -radius * 0.38, y: 0 },
    { x: -radius * 0.92, y: radius * 0.62 },
    { x: radius * 0.18, y: radius * 0.78 },
  ];
  const points: Array<number> = [];
  for (const point of local) {
    const world = rotatePoint(x, y, point.x, point.y, angle);
    points.push(world.x, world.y);
  }
  return points;
}

function drawLaserBeam(
  gfx: {
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  beam: LaserBeam,
): void {
  const fade = beam.lifeMs / Math.max(1, beam.maxLifeMs);
  gfx.moveTo(beam.x1, beam.y1);
  gfx.lineTo(beam.x2, beam.y2);
  gfx.stroke({ width: beam.width + 2.4, color: 0xff_2a_4a, alpha: 0.55 + 0.4 * fade });
  gfx.moveTo(beam.x1, beam.y1);
  gfx.lineTo(beam.x2, beam.y2);
  gfx.stroke({ width: Math.max(2.2, beam.width * 0.42), color: beam.color, alpha: 0.92 + 0.08 * fade });
}

function neonPulse(timeMs: number, enabled: boolean): number {
  return enabled ? 0.78 + 0.22 * Math.sin(timeMs / 90) : 1;
}

function mixRgb(from: number, to: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const fr = (from >> 16) & 255;
  const fg = (from >> 8) & 255;
  const fb = from & 255;
  const tr = (to >> 16) & 255;
  const tg = (to >> 8) & 255;
  const tb = to & 255;
  const r = Math.round(fr + (tr - fr) * clamped);
  const g = Math.round(fg + (tg - fg) * clamped);
  const b = Math.round(fb + (tb - fb) * clamped);
  return (r << 16) | (g << 8) | b;
}

function lightenRgb(color: number, amount: number): number {
  return mixRgb(color, 0xff_ff_ff, amount);
}

function hitFade(flashMs: number): number {
  if (flashMs <= 0) {
    return 0;
  }
  return Math.min(1, flashMs / HIT_TINT_MS);
}

function enemyHitColor(base: number, flashMs: number): number {
  const fade = hitFade(flashMs);
  if (fade <= 0) {
    return base;
  }
  return mixRgb(base, lightenRgb(base, 0.38), 0.42 * fade);
}

function playerHitColor(base: number, flashMs: number): number {
  const fade = playerHitFade(flashMs);
  if (fade <= 0) {
    return base;
  }
  return mixRgb(base, 0xff_3d_58, 0.74 * fade);
}

function drawFxRing(gfx: Graphics, burst: FxBurst): void {
  const life = Math.max(1, burst.maxLifeMs);
  const t = 1 - burst.lifeMs / life;
  const fade = Math.max(0, 1 - t);
  if (burst.kind === "pickup") {
    gfx.circle(burst.x, burst.y, burst.radius + t * 5);
    gfx.fill({ color: burst.color, alpha: 0.22 * fade });
    return;
  }
  if (burst.kind === "nanorepair") {
    gfx.circle(burst.x, burst.y, burst.radius + t * 18);
    gfx.stroke({ width: 2, color: burst.color, alpha: 0.55 * fade });
    return;
  }
  if (burst.kind === "levelup") {
    gfx.circle(burst.x, burst.y, burst.radius + t * 26);
    gfx.stroke({ width: 2.1, color: burst.color, alpha: 0.62 * fade });
    gfx.circle(burst.x, burst.y, burst.radius + t * 18);
    gfx.stroke({ width: 1.2, color: 0xe8_fb_ff, alpha: 0.28 * fade });
    return;
  }
  if (burst.kind === "exoMastery") {
    gfx.circle(burst.x, burst.y, burst.radius + t * 32);
    gfx.stroke({ width: 2.7, color: burst.color, alpha: 0.72 * fade });
    gfx.circle(burst.x, burst.y, burst.radius + t * 22);
    gfx.stroke({ width: 1.35, color: 0xff_e7_b0, alpha: 0.34 * fade });
    return;
  }
  if (burst.kind === "dash") {
    const radius = burst.radius + t * 20;
    gfx.circle(burst.x, burst.y, radius);
    gfx.stroke({ width: 1.8, color: burst.color, alpha: 0.5 * fade });
    const dirLen = Math.hypot(burst.dirX, burst.dirY);
    if (dirLen > 1e-6) {
      const dx = burst.dirX / dirLen;
      const dy = burst.dirY / dirLen;
      gfx.moveTo(burst.x + dx * (radius - 2), burst.y + dy * (radius - 2));
      gfx.lineTo(burst.x + dx * (radius + 11), burst.y + dy * (radius + 11));
      gfx.stroke({ width: 1.6, color: burst.color, alpha: 0.55 * fade });
    }
    return;
  }
  gfx.circle(burst.x, burst.y, burst.radius + t * 10);
  gfx.stroke({ width: 1.5, color: burst.color, alpha: 0.35 * fade });
}

function crusherPoints(x: number, y: number, radius: number): Array<number> {
  return [
    x - radius * 0.92,
    y - radius * 0.58,
    x + radius * 0.92,
    y - radius * 0.58,
    x + radius * 1.08,
    y,
    x + radius * 0.92,
    y + radius * 0.58,
    x - radius * 0.92,
    y + radius * 0.58,
    x - radius * 1.08,
    y,
  ];
}

function bossRelayBoostOuterRadius(enemy: { radius: number }, shape: string | undefined): number {
  if (shape === "omega") {
    return enemy.radius + 14;
  }
  return enemy.radius + 10;
}

function drawBossRelayBoost(
  gfx: Graphics,
  enemy: { x: number; y: number; radius: number },
  shape: string | undefined,
): void {
  const outer = bossRelayBoostOuterRadius(enemy, shape);
  gfx.circle(enemy.x, enemy.y, outer);
  gfx.stroke({ width: 1.7, color: 0xff_d2_4a, alpha: 0.9 });
  const tipY = enemy.y - outer - 8;
  gfx.poly([
    enemy.x,
    tipY - 5.5,
    enemy.x + 6.4,
    tipY + 3.2,
    enemy.x - 6.4,
    tipY + 3.2,
  ]);
  gfx.fill({ color: 0xff_e7_8a, alpha: 0.94 });
  gfx.poly([
    enemy.x,
    tipY - 5.5,
    enemy.x + 6.4,
    tipY + 3.2,
    enemy.x - 6.4,
    tipY + 3.2,
  ]);
  gfx.stroke({ width: 1.1, color: 0xff_f4_c2, alpha: 0.78 });
}

function drawBossOffscreenArrow(
  gfx: Graphics,
  bossX: number,
  bossY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  color: number,
  size: number,
): void {
  const marginX = 34;
  const marginTop = 108;
  const marginBottom = 36;
  const left = camX - viewW / 2 + marginX;
  const right = camX + viewW / 2 - marginX;
  const top = camY - viewH / 2 + marginTop;
  const bottom = camY + viewH / 2 - marginBottom;
  const x = Math.max(left, Math.min(right, bossX));
  const y = Math.max(top, Math.min(bottom, bossY));
  const angle = Math.atan2(bossY - y, bossX - x);
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.72,
    y + Math.sin(angle + 2.45) * size * 0.72,
    x + Math.cos(angle - 2.45) * size * 0.72,
    y + Math.sin(angle - 2.45) * size * 0.72,
  ]);
  gfx.fill({ color, alpha: 0.88 });
  gfx.poly([
    x + Math.cos(angle) * size,
    y + Math.sin(angle) * size,
    x + Math.cos(angle + 2.45) * size * 0.72,
    y + Math.sin(angle + 2.45) * size * 0.72,
    x + Math.cos(angle - 2.45) * size * 0.72,
    y + Math.sin(angle - 2.45) * size * 0.72,
  ]);
  gfx.stroke({ width: 1.2, color: 0xff_e7_b0, alpha: 0.7 });
}

function drawLightningStrike(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
  },
  strike: LightningStrike,
): void {
  if (strike.phase === "telegraph") {
    const t = 1 - strike.remainingMs / Math.max(1, strike.telegraphMaxMs);
    const fillAlpha = 0.06 + 0.2 * t;
    gfx.circle(strike.x, strike.y, strike.radius);
    gfx.fill({ color: LIGHTNING_FILL_COLOR, alpha: fillAlpha });
    gfx.circle(strike.x, strike.y, strike.radius);
    gfx.stroke({ width: 1.6, color: LIGHTNING_TELEGRAPH_COLOR, alpha: 0.42 + 0.38 * t });
    const shrink = strike.radius * (1 - 0.82 * t);
    gfx.circle(strike.x, strike.y, Math.max(5, shrink));
    gfx.stroke({ width: 1.35, color: LIGHTNING_RING_COLOR, alpha: 0.38 + 0.42 * t });
    return;
  }

  const fade = Math.max(0, strike.remainingMs / Math.max(1, LIGHTNING_BLAST_MS));
  gfx.circle(strike.x, strike.y, strike.radius);
  gfx.fill({ color: LIGHTNING_FILL_COLOR, alpha: 0.1 + 0.14 * fade });
  gfx.circle(strike.x, strike.y, strike.radius);
  gfx.stroke({ width: 2.1, color: LIGHTNING_TELEGRAPH_COLOR, alpha: 0.38 + 0.42 * fade });
  gfx.circle(strike.x, strike.y, Math.max(8, strike.radius * (0.28 + 0.18 * fade)));
  gfx.stroke({ width: 1.5, color: LIGHTNING_RING_COLOR, alpha: 0.45 + 0.4 * fade });

  const topY = strike.y - strike.radius * 2.35;
  gfx.moveTo(strike.x + 5, topY);
  gfx.lineTo(strike.x - 7, strike.y - strike.radius * 1.15);
  gfx.lineTo(strike.x + 6, strike.y - strike.radius * 0.42);
  gfx.lineTo(strike.x - 2, strike.y + 2);
  gfx.stroke({ width: 2.4, color: LIGHTNING_BOLT_CORE_COLOR, alpha: 0.28 + 0.5 * fade });
  gfx.moveTo(strike.x + 5, topY);
  gfx.lineTo(strike.x - 7, strike.y - strike.radius * 1.15);
  gfx.lineTo(strike.x + 6, strike.y - strike.radius * 0.42);
  gfx.lineTo(strike.x - 2, strike.y + 2);
  gfx.stroke({ width: 1.15, color: LIGHTNING_BOLT_COLOR, alpha: 0.42 + 0.5 * fade });
}

function drawOrbitalStrike(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
  },
  strike: OrbitalStrike,
): void {
  if (strike.phase === "telegraph") {
    const t = 1 - strike.remainingMs / Math.max(1, strike.telegraphMaxMs);
    gfx.circle(strike.x, strike.y, strike.radius);
    gfx.fill({ color: BIG_BOSS_ORBITAL_COLOR, alpha: 0.05 + 0.1 * t });
    drawDashedCircle(gfx, strike.x, strike.y, strike.radius, BIG_BOSS_ORBITAL_COLOR, 0.4 + 0.42 * t, 1.35);
    gfx.circle(strike.x, strike.y, Math.max(6, strike.radius * (0.18 + 0.22 * t)));
    gfx.stroke({ width: 1.2, color: BIG_BOSS_ORBITAL_BLAST_COLOR, alpha: 0.35 + 0.4 * t });
    return;
  }

  const fade = strike.remainingMs / 220;
  gfx.circle(strike.x, strike.y, strike.radius);
  gfx.fill({ color: BIG_BOSS_ORBITAL_BLAST_COLOR, alpha: 0.12 + 0.16 * fade });
  gfx.circle(strike.x, strike.y, strike.radius);
  gfx.stroke({ width: 2, color: BIG_BOSS_ORBITAL_COLOR, alpha: 0.55 + 0.3 * fade });
}

function drawDeathShard(gfx: Graphics, shard: DeathShard): void {
  const fade = Math.max(0, shard.lifeMs / Math.max(1, shard.maxLifeMs));
  const size = shard.size;
  gfx.poly([
    shard.x,
    shard.y - size,
    shard.x + size * 0.72,
    shard.y,
    shard.x,
    shard.y + size,
    shard.x - size * 0.72,
    shard.y,
  ]);
  gfx.fill({ color: shard.color, alpha: 0.82 * fade });
}

function popupLabel(popup: CombatPopup): string {
  const amount = formatFxNumber(popup.value);
  if (popup.kind === "heal") {
    return `+${amount} PV`;
  }
  if (popup.kind === "exo") {
    return formatExoMasteryPopup();
  }
  if (popup.kind === "hurt") {
    return `-${amount}`;
  }
  return amount;
}

function popupFill(popup: CombatPopup): number {
  if (popup.kind === "heal") {
    return 0x7d_ff_9a;
  }
  if (popup.kind === "exo") {
    return 0xff_c1_4a;
  }
  if (popup.kind === "hurt") {
    return 0xff_4d_6d;
  }
  return 0xff_e8_c8;
}

function drawPlayerPulseShot(
  gfx: {
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
  },
  shot: ProjectileState,
  timeMs: number,
): void {
  const tier = shot.overclockTier ?? 0;
  gfx.circle(shot.x, shot.y, shot.radius);
  gfx.fill({ color: shot.color, alpha: 1 });
  if (tier <= 0) {
    return;
  }

  const style = overclockNeonStyle(tier);
  const pulse = neonPulse(timeMs, style.pulse);
  const accent = overclockNeonAccent("pulse", shot.color);
  gfx.circle(shot.x, shot.y, shot.radius + style.ringPad);
  gfx.stroke({
    width: style.ringWidth,
    color: style.chromatic ? 0xf4_fd_ff : accent,
    alpha: style.ringAlpha * pulse,
  });
  if (style.chromatic) {
    gfx.circle(shot.x, shot.y, shot.radius + style.ringPad + 1.4);
    gfx.stroke({ width: 1.15, color: accent, alpha: 0.72 * pulse });
  }
  gfx.circle(shot.x, shot.y, Math.max(1.4, shot.radius * style.coreScale));
  gfx.fill({ color: 0xff_fb_f0, alpha: style.coreAlpha });
}

function drawChainBolt(
  gfx: {
    moveTo: (x: number, y: number) => void;
    lineTo: (x: number, y: number) => void;
    stroke: (style: { width: number; color: number; alpha: number }) => void;
    circle: (x: number, y: number, radius: number) => void;
    fill: (style: { color: number; alpha: number }) => void;
  },
  bolt: ChainBolt,
  timeMs: number,
  sizeFactor = 1,
): void {
  const fade = bolt.lifeMs / bolt.maxLifeMs;
  const tier = bolt.overclockTier ?? 0;
  const style = overclockNeonStyle(tier);
  const pulse = neonPulse(timeMs, style.pulse);
  const accent = overclockNeonAccent("teslaArc", bolt.color);
  const outerWidth = (tier <= 0 ? 5 : 5 + style.ringWidth) * sizeFactor;
  const outerAlpha = tier <= 0 ? 0.28 + 0.35 * fade : Math.min(1, (0.42 + 0.4 * fade) * pulse);
  const coreWidth = (tier <= 0 ? 2 : 2.2 + tier * 0.25) * sizeFactor;
  const coreColor = style.chromatic ? 0xff_ff_ff : 0xf4_fd_ff;

  for (let i = 0; i < bolt.points.length - 1; i += 1) {
    const from = bolt.points[i];
    const to = bolt.points[i + 1];
    if (!from || !to) {
      continue;
    }
    drawJaggedSegment(gfx, from.x, from.y, to.x, to.y, bolt.id + i * 13);
    gfx.stroke({ width: outerWidth, color: bolt.color, alpha: outerAlpha });
    drawJaggedSegment(gfx, from.x, from.y, to.x, to.y, bolt.id + i * 13);
    gfx.stroke({ width: coreWidth, color: coreColor, alpha: (0.55 + 0.4 * fade) * (tier > 0 ? pulse : 1) });
    if (style.chromatic) {
      drawJaggedSegment(gfx, from.x, from.y, to.x, to.y, bolt.id + i * 13);
      gfx.stroke({ width: 1.15, color: accent, alpha: 0.7 * fade * pulse });
    }
  }

  for (let i = 1; i < bolt.points.length; i += 1) {
    const point = bolt.points[i];
    if (!point) {
      continue;
    }
    gfx.circle(point.x, point.y, 7 + (1 - fade) * 6);
    gfx.stroke({ width: 2, color: 0xf4_fd_ff, alpha: 0.75 * fade });
    gfx.circle(point.x, point.y, 3.2);
    gfx.fill({ color: bolt.color, alpha: 0.9 * fade });
    if (tier > 0) {
      gfx.circle(point.x, point.y, 3.2 + style.ringPad);
      gfx.stroke({
        width: style.ringWidth,
        color: style.chromatic ? accent : 0xf4_fd_ff,
        alpha: style.ringAlpha * fade * pulse,
      });
    }
  }
}

function lerpChannel(from: number, to: number, t: number): number {
  return Math.round(from + (to - from) * t);
}

function lerpColor(from: number, to: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const r = lerpChannel((from >> 16) & 0xff, (to >> 16) & 0xff, clamped);
  const g = lerpChannel((from >> 8) & 0xff, (to >> 8) & 0xff, clamped);
  const b = lerpChannel(from & 0xff, to & 0xff, clamped);
  return (r << 16) | (g << 8) | b;
}

export async function createRenderer(host: HTMLElement): Promise<GameRenderer> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: ARENA.background,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  });
  host.append(app.canvas);

  const world = new Container();
  const grid = new Graphics();
  const obstaclesGfx = new Graphics();
  const zonesGfx = new Graphics();
  const gemsGfx = new Graphics();
  const scrapsGfx = new Graphics();
  const creditsGfx = new Graphics();
  const chestsGfx = new Graphics();
  const nanorepairsGfx = new Graphics();
  const perksGfx = new Graphics();
  const projectilesGfx = new Graphics();
  const enemiesGfx = new Graphics();
  const radioTowersGfx = new Graphics();
  const challengeGfx = new Graphics();
  const playerGfx = new Graphics();
  const fxGfx = new Graphics();
  const popupLayer = new Container();
  const popupTexts: Array<Text> = [];
  const chestPromptTexts: Array<Text> = [];
  const perkLabelTexts: Array<Text> = [];
  const toastTexts: Array<Text> = [];
  world.addChild(
    grid,
    obstaclesGfx,
    zonesGfx,
    gemsGfx,
    scrapsGfx,
    creditsGfx,
    chestsGfx,
    nanorepairsGfx,
    perksGfx,
    projectilesGfx,
    enemiesGfx,
    radioTowersGfx,
    challengeGfx,
    playerGfx,
    fxGfx,
    popupLayer,
  );
  app.stage.addChild(world);

  const ensurePopupText = (index: number): Text => {
    const existing = popupTexts[index];
    if (existing) {
      return existing;
    }
    const label = new Text({
      text: "",
      style: {
        fontFamily: "Share Tech Mono, ui-monospace, monospace",
        fontSize: 13,
        fontWeight: "700",
        fill: 0xff_e8_c8,
        stroke: { color: 0x07_09_0d, width: 3 },
      },
    });
    label.anchor.set(0.5, 1);
    popupLayer.addChild(label);
    popupTexts[index] = label;
    return label;
  };

  const ensureChestPromptText = (index: number): Text => {
    const existing = chestPromptTexts[index];
    if (existing) {
      return existing;
    }
    const label = new Text({
      text: "",
      style: {
        fontFamily: "Share Tech Mono, ui-monospace, monospace",
        fontSize: 13,
        fontWeight: "700",
        fill: 0xff_e8_c8,
        stroke: { color: 0x07_09_0d, width: 3 },
      },
    });
    label.anchor.set(0.5, 1);
    popupLayer.addChild(label);
    chestPromptTexts[index] = label;
    return label;
  };

  const ensurePerkLabelText = (index: number): Text => {
    const existing = perkLabelTexts[index];
    if (existing) {
      return existing;
    }
    const label = new Text({
      text: "",
      style: {
        fontFamily: "Share Tech Mono, ui-monospace, monospace",
        fontSize: 13,
        fontWeight: "700",
        fill: 0xff_f4_d8,
        stroke: { color: 0x07_09_0d, width: 3 },
      },
    });
    label.anchor.set(0.5, 1);
    popupLayer.addChild(label);
    perkLabelTexts[index] = label;
    return label;
  };

  const ensureToastText = (index: number): Text => {
    const existing = toastTexts[index];
    if (existing) {
      return existing;
    }
    const label = new Text({
      text: "",
      style: {
        fontFamily: "Share Tech Mono, ui-monospace, monospace",
        fontSize: 15,
        fontWeight: "700",
        fill: 0xff_e7_a0,
        stroke: { color: 0x07_09_0d, width: 3.5 },
      },
    });
    label.anchor.set(0.5, 1);
    popupLayer.addChild(label);
    toastTexts[index] = label;
    return label;
  };

  const idleChassis = requireChassis();
  let energyOutageBlend = 0;

  const drawArenaGrid = (outageBlend: number): void => {
    grid.clear();
    const size = ARENA.gridSize;
    const pad = size * 2;
    const left = -ARENA.halfWidth - pad;
    const right = ARENA.halfWidth + pad;
    const top = -ARENA.halfHeight - pad;
    const bottom = ARENA.halfHeight + pad;
    const startX = Math.floor(left / size) * size;
    const startY = Math.floor(top / size) * size;
    const minor = lerpColor(ARENA.gridMinor, ENERGY_OUTAGE_GRID_MINOR, outageBlend);
    const majorColor = lerpColor(ARENA.gridMajor, ENERGY_OUTAGE_GRID_MAJOR, outageBlend);
    const border = lerpColor(ARENA.gridMajor, ENERGY_OUTAGE_BORDER_COLOR, outageBlend);
    const dim = 1 - outageBlend * 0.22;

    if (outageBlend > 0.01) {
      grid.rect(-ARENA.halfWidth, -ARENA.halfHeight, ARENA.halfWidth * 2, ARENA.halfHeight * 2);
      grid.fill({ color: ENERGY_OUTAGE_BACKGROUND, alpha: 0.18 * outageBlend });
    }

    for (let x = startX; x <= right; x += size) {
      const major = Math.round(x / size) % ARENA.majorEvery === 0;
      grid.moveTo(x, top);
      grid.lineTo(x, bottom);
      grid.stroke({
        width: major ? 2 : 1,
        color: major ? majorColor : minor,
        alpha: (major ? 0.55 : 0.35) * dim,
      });
    }
    for (let y = startY; y <= bottom; y += size) {
      const major = Math.round(y / size) % ARENA.majorEvery === 0;
      grid.moveTo(left, y);
      grid.lineTo(right, y);
      grid.stroke({
        width: major ? 2 : 1,
        color: major ? majorColor : minor,
        alpha: (major ? 0.55 : 0.35) * dim,
      });
    }
    grid.rect(-ARENA.halfWidth, -ARENA.halfHeight, ARENA.halfWidth * 2, ARENA.halfHeight * 2);
    grid.stroke({ width: 3, color: border, alpha: 0.85 });
  };

  drawArenaGrid(0);

  const draw = (state: GameState | null): void => {
    const viewW = app.screen.width;
    const viewH = app.screen.height;
    const camX = state?.player.x ?? 0;
    const camY = state?.player.y ?? 0;
    world.position.set(viewW / 2 - camX, viewH / 2 - camY);

    const outageTarget = state && isEnergyOutageActive(state) ? 1 : 0;
    energyOutageBlend += (outageTarget - energyOutageBlend) * ENERGY_OUTAGE_AMBIANCE_FADE;
    if (Math.abs(outageTarget - energyOutageBlend) < 0.01) {
      energyOutageBlend = outageTarget;
    }
    drawArenaGrid(energyOutageBlend);
    app.renderer.background.color = lerpColor(
      ARENA.background,
      ENERGY_OUTAGE_BACKGROUND,
      energyOutageBlend,
    );

    zonesGfx.clear();
    obstaclesGfx.clear();
    gemsGfx.clear();
    scrapsGfx.clear();
    creditsGfx.clear();
    chestsGfx.clear();
    nanorepairsGfx.clear();
    perksGfx.clear();
    projectilesGfx.clear();
    enemiesGfx.clear();
    radioTowersGfx.clear();
    challengeGfx.clear();
    playerGfx.clear();
    fxGfx.clear();
    hidePooledLabels(popupTexts);
    hidePooledLabels(chestPromptTexts);
    hidePooledLabels(perkLabelTexts);
    hidePooledLabels(toastTexts);

    if (!state) {
      playerGfx.circle(0, 0, idleChassis.radius + 6);
      playerGfx.stroke({ width: 2, color: idleChassis.color, alpha: 0.35 });
      return;
    }

    const energyOutage = isEnergyOutageActive(state);

    const chassis = requireChassis(state.chassisId);

    const pad = 80;
    const viewLeft = camX - viewW / 2 - pad;
    const viewRight = camX + viewW / 2 + pad;
    const viewTop = camY - viewH / 2 - pad;
    const viewBottom = camY + viewH / 2 + pad;
    const view = { left: viewLeft, right: viewRight, top: viewTop, bottom: viewBottom };
    const inView = (x: number, y: number, radius: number): boolean =>
      x + radius >= viewLeft && x - radius <= viewRight && y + radius >= viewTop && y - radius <= viewBottom;

    for (const obstacle of state.obstacles) {
      const reach = Math.max(obstacle.halfWidth, obstacle.halfHeight) + 12;
      if (!inView(obstacle.x, obstacle.y, reach)) {
        continue;
      }
      const left = obstacle.x - obstacle.halfWidth;
      const top = obstacle.y - obstacle.halfHeight;
      const width = obstacle.halfWidth * 2;
      const height = obstacle.halfHeight * 2;
      obstaclesGfx.rect(left + 5, top + 6, width, height);
      obstaclesGfx.fill({ color: OBSTACLE_SHADOW_COLOR, alpha: 0.34 });
      obstaclesGfx.rect(left, top, width, height);
      obstaclesGfx.fill({ color: OBSTACLE_BODY_COLOR, alpha: 0.97 });
      obstaclesGfx.rect(left + 4, top + 4, Math.max(2, width - 8), Math.max(2, height - 8));
      obstaclesGfx.stroke({ width: 1.35, color: OBSTACLE_BEVEL_COLOR, alpha: 0.82 });
      obstaclesGfx.rect(left, top, width, height);
      obstaclesGfx.stroke({ width: 2.35, color: OBSTACLE_FRAME_COLOR, alpha: 0.96 });
      const mark = obstacle.kind === "pillar" ? OBSTACLE_MARK_CYAN : OBSTACLE_MARK_AMBER;
      if (obstacle.kind === "wall") {
        const stripeW = Math.max(10, width - 18);
        obstaclesGfx.rect(obstacle.x - stripeW / 2, obstacle.y - 5.2, stripeW, 2.4);
        obstaclesGfx.fill({ color: OBSTACLE_STRIPE_COLOR, alpha: 0.42 });
        obstaclesGfx.rect(obstacle.x - stripeW / 2, obstacle.y + 2.8, stripeW, 2.4);
        obstaclesGfx.fill({ color: mark, alpha: 0.38 });
      } else if (obstacle.kind === "block") {
        obstaclesGfx.rect(left + 8, obstacle.y - 2.2, Math.max(10, width - 16), 4.4);
        obstaclesGfx.fill({ color: OBSTACLE_STRIPE_COLOR, alpha: 0.4 });
        obstaclesGfx.rect(obstacle.x - 8, obstacle.y - 1.4, 16, 2.8);
        obstaclesGfx.fill({ color: mark, alpha: 0.48 });
      } else {
        obstaclesGfx.rect(obstacle.x - 8, obstacle.y - 1.5, 16, 3);
        obstaclesGfx.fill({ color: mark, alpha: 0.52 });
        obstaclesGfx.rect(obstacle.x - 1.5, obstacle.y - 8, 3, 16);
        obstaclesGfx.fill({ color: mark, alpha: 0.44 });
      }
    }

    for (const strike of state.orbitalStrikes) {
      if (!inView(strike.x, strike.y, strike.radius + 8)) {
        continue;
      }
      drawOrbitalStrike(zonesGfx, strike);
    }

    for (const strike of state.lightningStrikes) {
      const reach = strike.radius * 2.5;
      if (!inView(strike.x, strike.y, reach)) {
        continue;
      }
      drawLightningStrike(zonesGfx, strike);
    }

    const gravityFade =
      state.activeEvent?.id === "gravityShift"
        ? gravityShiftFade(state.activeEvent.remainingMs, state.activeEvent.durationMs)
        : 0;
    if (gravityFade > 0) {
      const spin = (state.timeMs / 1000) * GRAVITY_WELL_SPIN_RAD_PER_SEC;
      for (const well of state.gravityWells) {
        if (inView(well.x, well.y, well.radius + 8)) {
          drawGravityWell(zonesGfx, well, gravityFade, spin);
        }
        drawGravityWellOffscreenArrow(
          zonesGfx,
          well.x,
          well.y,
          camX,
          camY,
          viewW,
          viewH,
          gravityFade,
        );
      }
    }

    for (const zone of state.jammerZones) {
      if (!inView(zone.x, zone.y, zone.radius)) {
        continue;
      }
      drawJammerZone(zonesGfx, zone);
    }

    for (const gem of state.gems) {
      if (!inView(gem.x, gem.y, gem.radius)) {
        continue;
      }
      gemsGfx.poly([
        gem.x,
        gem.y - gem.radius,
        gem.x + gem.radius,
        gem.y,
        gem.x,
        gem.y + gem.radius,
        gem.x - gem.radius,
        gem.y,
      ]);
      gemsGfx.fill({ color: 0x5d_ff_b0, alpha: 0.95 });
      gemsGfx.poly([
        gem.x,
        gem.y - gem.radius,
        gem.x + gem.radius,
        gem.y,
        gem.x,
        gem.y + gem.radius,
        gem.x - gem.radius,
        gem.y,
      ]);
      gemsGfx.stroke({ width: 1, color: 0xd9_ff_e9, alpha: 0.8 });
    }

    for (const scrap of state.scrapDrops) {
      if (!inView(scrap.x, scrap.y, scrap.radius)) {
        continue;
      }
      scrapsGfx.poly(regularPolygonPoints(scrap.x, scrap.y, scrap.radius, 6, -Math.PI / 2));
      scrapsGfx.fill({ color: SCRAP_COLOR, alpha: 0.96 });
      scrapsGfx.poly(regularPolygonPoints(scrap.x, scrap.y, scrap.radius * 0.42, 6, -Math.PI / 2));
      scrapsGfx.fill({ color: SCRAP_HOLE_COLOR, alpha: 0.96 });
      scrapsGfx.poly(regularPolygonPoints(scrap.x, scrap.y, scrap.radius, 6, -Math.PI / 2));
      scrapsGfx.stroke({ width: 1.15, color: SCRAP_CORE_COLOR, alpha: 0.88 });
    }

    for (const credit of state.creditDrops) {
      if (!inView(credit.x, credit.y, credit.radius + 4)) {
        continue;
      }
      const halfW = credit.radius * 1.15;
      const halfH = credit.radius * 0.78;
      creditsGfx.roundRect(credit.x - halfW, credit.y - halfH, halfW * 2, halfH * 2, 2.2);
      creditsGfx.fill({ color: CREDIT_COLOR, alpha: 0.96 });
      creditsGfx.roundRect(credit.x - halfW, credit.y - halfH, halfW * 2, halfH * 2, 2.2);
      creditsGfx.stroke({ width: 1.2, color: CREDIT_EDGE_COLOR, alpha: 0.9 });
      creditsGfx.circle(credit.x, credit.y, Math.max(1.8, credit.radius * 0.28));
      creditsGfx.fill({ color: CREDIT_CORE_COLOR, alpha: 0.95 });
    }

    const chestCost = getScrapChestCost(state.chestsOpened);
    const chestAffordable = state.scraps >= chestCost;
    let chestPromptIndex = 0;
    for (const chest of state.chests) {
      if (!inView(chest.x, chest.y, chest.radius + 28)) {
        continue;
      }
      const inRange = isPlayerInChestRange(state, chest);
      const ready = inRange && chestAffordable;
      const half = chest.radius;
      chestsGfx.roundRect(chest.x - half, chest.y - half * 0.78, half * 2, half * 1.56, 3);
      chestsGfx.fill({ color: SCRAP_CHEST_BODY_COLOR, alpha: 0.96 });
      chestsGfx.roundRect(chest.x - half, chest.y - half * 0.78, half * 2, half * 1.56, 3);
      chestsGfx.stroke({
        width: ready ? 2.4 : 1.7,
        color: SCRAP_CHEST_FRAME_COLOR,
        alpha: ready ? 0.98 : 0.82,
      });
      chestsGfx.rect(chest.x - half + 3, chest.y - 2.2, half * 2 - 6, 3.2);
      chestsGfx.fill({ color: SCRAP_CHEST_FRAME_COLOR, alpha: 0.7 });
      chestsGfx.circle(chest.x, chest.y + 1, ready ? 5.2 : 4.2);
      chestsGfx.fill({
        color: ready ? SCRAP_CHEST_CORE_READY_COLOR : SCRAP_CHEST_CORE_COLOR,
        alpha: ready ? 0.95 : 0.72,
      });

      const prompt = ensureChestPromptText(chestPromptIndex);
      chestPromptIndex += 1;
      prompt.visible = true;
      prompt.text = formatScrapChestPrompt(chestCost, ready);
      prompt.x = chest.x;
      prompt.y = chest.y - chest.radius - 8;
      prompt.alpha = ready ? 0.98 : 0.48;
      prompt.style.fill = ready ? 0xff_f1_c2 : 0x8a_a4_ad;
      prompt.style.fontSize = ready ? 15 : 12;
    }

    const pulse = 0.82 + 0.18 * Math.sin(state.timeMs / 140);
    for (const pack of state.nanorepairs) {
      if (!inView(pack.x, pack.y, pack.radius + 8)) {
        continue;
      }
      const size = pack.radius * pulse;
      nanorepairsGfx.poly([
        pack.x,
        pack.y - size,
        pack.x + size,
        pack.y,
        pack.x,
        pack.y + size,
        pack.x - size,
        pack.y,
      ]);
      nanorepairsGfx.fill({ color: NANOREPAIR_COLOR, alpha: 0.28 });
      const arm = size * 0.72;
      const thickness = Math.max(2.2, size * 0.28);
      nanorepairsGfx.rect(pack.x - thickness / 2, pack.y - arm, thickness, arm * 2);
      nanorepairsGfx.rect(pack.x - arm, pack.y - thickness / 2, arm * 2, thickness);
      nanorepairsGfx.fill({ color: NANOREPAIR_COLOR, alpha: 0.98 });
      nanorepairsGfx.circle(pack.x, pack.y, Math.max(1.6, size * 0.18));
      nanorepairsGfx.fill({ color: NANOREPAIR_CORE_COLOR, alpha: 0.95 });
    }

    let perkLabelIndex = 0;
    for (const drop of state.perks) {
      if (!inView(drop.x, drop.y, drop.radius + 18)) {
        continue;
      }
      const visual = perkGroundVisual(drop, state.timeMs);
      const drawY = drop.y + visual.bobY;
      drawPerkGift(
        perksGfx,
        drop.perkId,
        drop.x,
        drawY,
        drop.radius,
        visual.fade,
        visual.glow,
        visual.ringRatio,
        visual.showRing,
      );
      const def = perkDef(drop.perkId);
      const label = ensurePerkLabelText(perkLabelIndex);
      perkLabelIndex += 1;
      label.visible = true;
      label.text = def.name;
      label.x = drop.x;
      label.y = drawY - drop.radius - 10;
      label.alpha = 0.55 + 0.45 * visual.fade;
      label.style.fill = def.coreColor;
    }

    drawJackpotCoins(perksGfx, state);
    drawJackpotSlotMachine(perksGfx, state);

    for (const shot of state.projectiles) {
      if (!inView(shot.x, shot.y, shot.radius + 4)) {
        continue;
      }
      if (shot.owner === "enemy") {
        projectilesGfx.poly([
          shot.x,
          shot.y - shot.radius,
          shot.x + shot.radius,
          shot.y,
          shot.x,
          shot.y + shot.radius,
          shot.x - shot.radius,
          shot.y,
        ]);
        projectilesGfx.fill({ color: shot.color, alpha: 1 });
        continue;
      }
      drawPlayerPulseShot(projectilesGfx, shot, state.timeMs);
    }

    for (const bolt of state.chains) {
      drawChainBolt(projectilesGfx, bolt, state.timeMs, surpuissanceSizeFactor(state));
    }

    for (const beam of state.lasers) {
      drawLaserBeam(projectilesGfx, beam);
    }

    for (const enemy of state.enemies) {
      const support = ENEMIES[enemy.defId]?.support;
      if (!support || enemy.hp <= 0 || !inView(enemy.x, enemy.y, support.auraRadius)) {
        continue;
      }
      enemiesGfx.circle(enemy.x, enemy.y, support.auraRadius);
      enemiesGfx.stroke({
        width: 1.15,
        color: ENEMIES[enemy.defId]?.color ?? 0xf0_c1_4a,
        alpha: 0.28,
      });
    }

    const miniBoss = livingMiniBoss(state);
    const miniBossRuntime = state.miniBoss;
    if (
      miniBoss &&
      miniBossRuntime &&
      (miniBossRuntime.phase === "chargeAim" ||
        miniBossRuntime.phase === "chargeLock" ||
        miniBossRuntime.phase === "charge")
    ) {
      const corridor = miniBossCorridorFromRuntime(miniBoss, miniBossRuntime);
      const locked = miniBossRuntime.phase !== "chargeAim";
      const color = locked ? MINI_BOSS_CORRIDOR_LOCK : MINI_BOSS_CORRIDOR_AIM;
      enemiesGfx.poly(
        chargeCorridorPoints(corridor.x1, corridor.y1, corridor.x2, corridor.y2, corridor.halfWidth),
      );
      enemiesGfx.fill({ color, alpha: locked ? 0.2 : 0.12 });
      enemiesGfx.poly(
        chargeCorridorPoints(corridor.x1, corridor.y1, corridor.x2, corridor.y2, corridor.halfWidth),
      );
      enemiesGfx.stroke({ width: locked ? 2.2 : 1.5, color, alpha: locked ? 0.9 : 0.72 });
    }

    for (const enemy of state.enemies) {
      const def = ENEMIES[enemy.defId];
      const laser = def?.laser;
      const telegraphing = enemy.telegraphMs > 0 && !energyOutage;
      const rawTelegraphBeam =
        laser && telegraphing
          ? sniperTelegraphBeam(
              enemy.x,
              enemy.y,
              enemy.aimX,
              enemy.aimY,
              state.player.x,
              state.player.y,
              laser.beamLength,
            )
          : null;
      const clippedTelegraph = rawTelegraphBeam
        ? clipSegmentAgainstObstacles(
            state.obstacles,
            rawTelegraphBeam.x1,
            rawTelegraphBeam.y1,
            rawTelegraphBeam.x2,
            rawTelegraphBeam.y2,
            (laser?.beamWidth ?? 7) * 0.5,
          )
        : null;
      const telegraphBeam =
        rawTelegraphBeam && clippedTelegraph
          ? {
              x1: rawTelegraphBeam.x1,
              y1: rawTelegraphBeam.y1,
              x2: clippedTelegraph.x,
              y2: clippedTelegraph.y,
            }
          : null;
      const telegraphVisible = telegraphBeam
        ? segmentBoundsIntersectView(
            telegraphBeam.x1,
            telegraphBeam.y1,
            telegraphBeam.x2,
            telegraphBeam.y2,
            Math.max(8, (laser?.beamWidth ?? 7) + 4),
            view,
          )
        : telegraphing && inView(enemy.aimX, enemy.aimY, 96);
      const cullPad =
        enemy.isElite || def?.shape === "crusher" || def?.shape === "omega"
          ? enemy.radius + 42
          : enemy.radius + 24;
      if (!inView(enemy.x, enemy.y, cullPad) && !telegraphVisible) {
        continue;
      }
      const color = enemyHitColor(def?.color ?? 0xff_4d_6d, enemy.hitFlashMs);
      const telegraphMax = def?.ranged?.telegraphMs ?? def?.laser?.telegraphMs ?? 400;
      const telegraphT = telegraphing ? 1 - enemy.telegraphMs / Math.max(1, telegraphMax) : 0;

      if (laser && telegraphing && telegraphBeam) {
        const locked = enemy.aimLocked;
        enemiesGfx.moveTo(telegraphBeam.x1, telegraphBeam.y1);
        enemiesGfx.lineTo(telegraphBeam.x2, telegraphBeam.y2);
        enemiesGfx.stroke({
          width: locked ? 2.2 : 1.35,
          color: laser.aimColor,
          alpha: locked ? 0.92 : 0.78,
        });
      } else if (telegraphing) {
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 8 + telegraphT * 10);
        enemiesGfx.stroke({
          width: 2.4,
          color: 0xff_f1_9a,
          alpha: 0.45 + 0.45 * telegraphT,
        });
        enemiesGfx.circle(enemy.x, enemy.y, 4 + telegraphT * 3);
        enemiesGfx.fill({ color: 0xff_fb_d6, alpha: 0.55 + 0.4 * telegraphT });
      }

      if (enemy.isElite) {
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 7.2);
        enemiesGfx.stroke({ width: 2.4, color: ELITE_RING_MAGENTA, alpha: 0.92 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 4.4);
        enemiesGfx.stroke({ width: 2.1, color: ELITE_RING_GOLD, alpha: 0.96 });
      }
      if (enemy.challengeMarked) {
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 6.4);
        enemiesGfx.stroke({ width: 2.2, color: CHALLENGE_MARK_COLOR, alpha: 0.92 });
      }
      if (enemy.defId === GOLDEN_MOB_ENEMY_ID) {
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 5.2);
        enemiesGfx.stroke({ width: 2.1, color: CHALLENGE_GOLDEN_COLOR, alpha: 0.9 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.28);
        enemiesGfx.fill({ color: CHALLENGE_GOLDEN_CORE_COLOR, alpha: 0.95 });
      }

      if (def?.shape === "demon" || enemy.defId === DEMON_ENEMY_ID) {
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 10);
        enemiesGfx.fill({ color: DEMON_ACCENT_COLOR, alpha: 0.16 });
        enemiesGfx.poly([
          enemy.x,
          enemy.y - enemy.radius * 1.12,
          enemy.x + enemy.radius * 0.92,
          enemy.y - enemy.radius * 0.18,
          enemy.x + enemy.radius * 0.62,
          enemy.y + enemy.radius * 0.92,
          enemy.x - enemy.radius * 0.62,
          enemy.y + enemy.radius * 0.92,
          enemy.x - enemy.radius * 0.92,
          enemy.y - enemy.radius * 0.18,
        ]);
        enemiesGfx.fill({ color, alpha: 0.97 });
        enemiesGfx.poly([
          enemy.x - enemy.radius * 0.42,
          enemy.y - enemy.radius * 0.08,
          enemy.x - enemy.radius * 0.18,
          enemy.y + enemy.radius * 0.12,
          enemy.x - enemy.radius * 0.5,
          enemy.y + enemy.radius * 0.18,
        ]);
        enemiesGfx.fill({ color: DEMON_CORE_COLOR, alpha: 0.95 });
        enemiesGfx.poly([
          enemy.x + enemy.radius * 0.42,
          enemy.y - enemy.radius * 0.08,
          enemy.x + enemy.radius * 0.18,
          enemy.y + enemy.radius * 0.12,
          enemy.x + enemy.radius * 0.5,
          enemy.y + enemy.radius * 0.18,
        ]);
        enemiesGfx.fill({ color: DEMON_CORE_COLOR, alpha: 0.95 });
        enemiesGfx.moveTo(enemy.x - enemy.radius * 0.38, enemy.y - enemy.radius * 0.72);
        enemiesGfx.lineTo(enemy.x - enemy.radius * 0.18, enemy.y - enemy.radius * 1.18);
        enemiesGfx.lineTo(enemy.x - enemy.radius * 0.02, enemy.y - enemy.radius * 0.62);
        enemiesGfx.fill({ color: DEMON_ACCENT_COLOR, alpha: 0.95 });
        enemiesGfx.moveTo(enemy.x + enemy.radius * 0.38, enemy.y - enemy.radius * 0.72);
        enemiesGfx.lineTo(enemy.x + enemy.radius * 0.18, enemy.y - enemy.radius * 1.18);
        enemiesGfx.lineTo(enemy.x + enemy.radius * 0.02, enemy.y - enemy.radius * 0.62);
        enemiesGfx.fill({ color: DEMON_ACCENT_COLOR, alpha: 0.95 });
        enemiesGfx.circle(enemy.x, enemy.y + enemy.radius * 0.28, enemy.radius * 0.16);
        enemiesGfx.fill({ color: 0x1a_04_08, alpha: 0.95 });
      } else if (def?.shape === "omega") {
        const phase2 = enemy.maxHp > 0 && enemy.hp / enemy.maxHp < 0.5;
        const body = phase2 ? BIG_BOSS_PHASE2_COLOR : color;
        const accent = phase2 ? BIG_BOSS_PHASE2_ACCENT : BIG_BOSS_ACCENT_COLOR;
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius + 8);
        enemiesGfx.stroke({ width: 2.2, color: accent, alpha: 0.72 });
        drawRegularPolygon(enemiesGfx, enemy.x, enemy.y, enemy.radius, 8, -Math.PI / 8);
        enemiesGfx.fill({ color: body, alpha: 0.96 });
        drawRegularPolygon(enemiesGfx, enemy.x, enemy.y, enemy.radius * 0.62, 8, Math.PI / 8);
        enemiesGfx.fill({ color: BIG_BOSS_CORE_COLOR, alpha: 0.94 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.28);
        enemiesGfx.fill({ color: accent, alpha: 0.95 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.12);
        enemiesGfx.fill({ color: 0xff_f4_d2, alpha: 0.95 });
        drawRegularPolygon(enemiesGfx, enemy.x, enemy.y, enemy.radius, 8, -Math.PI / 8);
        enemiesGfx.stroke({ width: 2.2, color: accent, alpha: 0.9 });
      } else if (def?.shape === "crusher") {
        enemiesGfx.poly(crusherPoints(enemy.x, enemy.y, enemy.radius));
        enemiesGfx.fill({ color, alpha: 0.96 });
        enemiesGfx.rect(enemy.x - enemy.radius * 0.78, enemy.y - enemy.radius * 0.78, enemy.radius * 1.56, 7);
        enemiesGfx.fill({ color: MINI_BOSS_CORE_COLOR, alpha: 0.92 });
        enemiesGfx.rect(enemy.x - enemy.radius * 0.78, enemy.y + enemy.radius * 0.58, enemy.radius * 1.56, 7);
        enemiesGfx.fill({ color: MINI_BOSS_CORE_COLOR, alpha: 0.92 });
        enemiesGfx.poly(regularPolygonPoints(enemy.x, enemy.y, enemy.radius * 0.34, 6, -Math.PI / 6));
        enemiesGfx.fill({ color: MINI_BOSS_ACCENT_COLOR, alpha: 0.95 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.14);
        enemiesGfx.fill({ color: 0xff_f1_c2, alpha: 0.95 });
        enemiesGfx.poly(crusherPoints(enemy.x, enemy.y, enemy.radius));
        enemiesGfx.stroke({ width: 2, color: MINI_BOSS_ACCENT_COLOR, alpha: 0.88 });
      } else if (def?.shape === "octagon") {
        enemiesGfx.poly(regularPolygonPoints(enemy.x, enemy.y, enemy.radius, 8, -Math.PI / 8));
        enemiesGfx.fill({ color, alpha: 0.96 });
        enemiesGfx.poly(regularPolygonPoints(enemy.x, enemy.y, enemy.radius * 0.48, 8, -Math.PI / 8));
        enemiesGfx.fill({ color: 0x14_2a_08, alpha: 0.94 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.18);
        enemiesGfx.fill({ color: 0xe8_ff_b0, alpha: 0.95 });
      } else if (def?.shape === "hexagon") {
        enemiesGfx.poly(regularPolygonPoints(enemy.x, enemy.y, enemy.radius, 6, -Math.PI / 2));
        enemiesGfx.fill({ color, alpha: 0.96 });
        enemiesGfx.poly(regularPolygonPoints(enemy.x, enemy.y, enemy.radius * 0.46, 6, -Math.PI / 2));
        enemiesGfx.fill({ color: 0x3a_2a_08, alpha: 0.94 });
        enemiesGfx.circle(enemy.x, enemy.y, enemy.radius * 0.18);
        enemiesGfx.fill({ color: 0xff_f1_c2, alpha: 0.95 });
      } else if (def?.shape === "diamond") {
        enemiesGfx.poly([
          enemy.x,
          enemy.y - enemy.radius,
          enemy.x + enemy.radius,
          enemy.y,
          enemy.x,
          enemy.y + enemy.radius,
          enemy.x - enemy.radius,
          enemy.y,
        ]);
        enemiesGfx.fill({ color, alpha: 0.96 });
        enemiesGfx.poly([
          enemy.x,
          enemy.y - enemy.radius * 0.42,
          enemy.x + enemy.radius * 0.42,
          enemy.y,
          enemy.x,
          enemy.y + enemy.radius * 0.42,
          enemy.x - enemy.radius * 0.42,
          enemy.y,
        ]);
        enemiesGfx.fill({ color: telegraphing ? 0xff_fb_d6 : 0x3a_14_08, alpha: 0.92 });
      } else if (def?.shape === "chevron") {
        const faceX = telegraphing ? enemy.aimX : state.player.x;
        const faceY = telegraphing ? enemy.aimY : state.player.y;
        const angle = Math.atan2(faceY - enemy.y, faceX - enemy.x);
        enemiesGfx.poly(chevronPoints(enemy.x, enemy.y, enemy.radius, angle));
        enemiesGfx.fill({ color, alpha: 0.96 });
        const sight = rotatePoint(enemy.x, enemy.y, enemy.radius * 0.42, 0, angle);
        enemiesGfx.circle(sight.x, sight.y, enemy.radius * 0.34);
        enemiesGfx.fill({ color: 0xf4_fd_ff, alpha: 0.95 });
        enemiesGfx.circle(sight.x, sight.y, enemy.radius * 0.16);
        enemiesGfx.fill({
          color: telegraphing ? 0xff_2a_4a : 0x7a_12_22,
          alpha: 0.96,
        });
        const tick = enemy.radius * 0.52;
        enemiesGfx.moveTo(sight.x - Math.cos(angle) * tick, sight.y - Math.sin(angle) * tick);
        enemiesGfx.lineTo(sight.x + Math.cos(angle) * tick, sight.y + Math.sin(angle) * tick);
        enemiesGfx.stroke({ width: 1.2, color: 0xff_2a_4a, alpha: 0.9 });
        enemiesGfx.moveTo(
          sight.x + Math.cos(angle + Math.PI / 2) * tick * 0.72,
          sight.y + Math.sin(angle + Math.PI / 2) * tick * 0.72,
        );
        enemiesGfx.lineTo(
          sight.x - Math.cos(angle + Math.PI / 2) * tick * 0.72,
          sight.y - Math.sin(angle + Math.PI / 2) * tick * 0.72,
        );
        enemiesGfx.stroke({ width: 1.2, color: 0xff_2a_4a, alpha: 0.9 });
      } else {
        enemiesGfx.poly([
          enemy.x,
          enemy.y - enemy.radius,
          enemy.x + enemy.radius,
          enemy.y + enemy.radius * 0.75,
          enemy.x - enemy.radius,
          enemy.y + enemy.radius * 0.75,
        ]);
        enemiesGfx.fill({ color, alpha: 0.95 });
        enemiesGfx.circle(enemy.x, enemy.y + 1, 3);
        enemiesGfx.fill({ color: 0x1a_0b_10, alpha: 0.9 });
      }

      if (enemy.isElite) {
        if (def?.shape === "diamond") {
          enemiesGfx.poly([
            enemy.x,
            enemy.y - enemy.radius,
            enemy.x + enemy.radius,
            enemy.y,
            enemy.x,
            enemy.y + enemy.radius,
            enemy.x - enemy.radius,
            enemy.y,
          ]);
          enemiesGfx.stroke({ width: 1.7, color: ELITE_RING_HIGHLIGHT, alpha: 0.95 });
        } else {
          enemiesGfx.poly([
            enemy.x,
            enemy.y - enemy.radius,
            enemy.x + enemy.radius,
            enemy.y + enemy.radius * 0.75,
            enemy.x - enemy.radius,
            enemy.y + enemy.radius * 0.75,
          ]);
          enemiesGfx.stroke({ width: 1.7, color: ELITE_RING_HIGHLIGHT, alpha: 0.95 });
        }

        const barW = ELITE_HP_BAR_WIDTH;
        const barH = ELITE_HP_BAR_HEIGHT;
        const barX = enemy.x - barW / 2;
        const barY = enemy.y - enemy.radius - 11;
        const ratio = enemy.maxHp > 0 ? Math.max(0, Math.min(1, enemy.hp / enemy.maxHp)) : 0;
        enemiesGfx.rect(barX, barY, barW, barH);
        enemiesGfx.fill({ color: ELITE_HP_BAR_BACK, alpha: 0.92 });
        if (ratio > 0) {
          enemiesGfx.rect(barX, barY, barW * ratio, barH);
          enemiesGfx.fill({ color: ELITE_HP_BAR_FILL, alpha: 0.96 });
        }
        enemiesGfx.rect(barX, barY, barW, barH);
        enemiesGfx.stroke({ width: 1, color: ELITE_RING_HIGHLIGHT, alpha: 0.88 });
      }

      if (enemy.supportBuffed) {
        if (def?.shape === "crusher" || def?.shape === "omega") {
          drawBossRelayBoost(enemiesGfx, enemy, def.shape);
        } else {
          const buffY = enemy.isElite ? enemy.y - enemy.radius - 16.5 : enemy.y - enemy.radius - 3.2;
          enemiesGfx.circle(enemy.x, buffY, 2.15);
          enemiesGfx.fill({ color: 0xff_e7_8a, alpha: 0.92 });
        }
      }
    }

    const bigBoss = livingBigBoss(state);
    const bigBossRuntime = state.bigBoss;
    if (
      !energyOutage &&
      bigBoss &&
      bigBossRuntime &&
      (bigBossRuntime.phase === "laserTelegraph" || bigBossRuntime.phase === "laserSpin")
    ) {
      const beams = bigBossLaserBeams(bigBoss, bigBossRuntime.laserAngle);
      const active = bigBossRuntime.phase === "laserSpin";
      const beamColor = active ? BIG_BOSS_LASER_ACTIVE_COLOR : BIG_BOSS_LASER_TELEGRAPH_COLOR;
      for (const beam of beams) {
        const clipped = clipSegmentAgainstObstacles(
          state.obstacles,
          beam.x1,
          beam.y1,
          beam.x2,
          beam.y2,
          beam.width * 0.5,
        );
        enemiesGfx.moveTo(beam.x1, beam.y1);
        enemiesGfx.lineTo(clipped.x, clipped.y);
        enemiesGfx.stroke({
          width: active ? beam.width : Math.max(2, beam.width * 0.45),
          color: beamColor,
          alpha: active ? 0.88 : 0.62,
        });
      }
    }

    if (miniBoss && !inView(miniBoss.x, miniBoss.y, miniBoss.radius)) {
      drawBossOffscreenArrow(enemiesGfx, miniBoss.x, miniBoss.y, camX, camY, viewW, viewH, MINI_BOSS_OFFSCREEN_COLOR, 11);
    }
    if (bigBoss && !inView(bigBoss.x, bigBoss.y, bigBoss.radius)) {
      drawBossOffscreenArrow(enemiesGfx, bigBoss.x, bigBoss.y, camX, camY, viewW, viewH, BIG_BOSS_OFFSCREEN_COLOR, 13);
    }

    for (const tower of state.radioTowers) {
      const fade = radioTowerVisualFade(tower.ageMs, tower.fadeOutMs);
      if (inView(tower.x, tower.y, tower.chargeRadius + 20)) {
        drawRadioTower(radioTowersGfx, tower);
      }
      if (!(tower.fadeOutMs > 0)) {
        drawRadioTowerOffscreenArrow(
          radioTowersGfx,
          tower.x,
          tower.y,
          camX,
          camY,
          viewW,
          viewH,
          fade,
        );
      }
    }

    for (const terminal of state.challengeTerminals) {
      if (inView(terminal.x, terminal.y, terminal.bodyRadius + 28)) {
        drawChallengeTerminal(challengeGfx, terminal);
      }
      if (!terminal.activated && inView(terminal.x, terminal.y, terminal.bodyRadius + 28)) {
        const ready = isPlayerInChallengeTerminalRange(state, terminal) && !state.activeChallenge;
        const prompt = ensureChestPromptText(chestPromptIndex);
        chestPromptIndex += 1;
        prompt.visible = true;
        prompt.text = formatChallengeInteractPrompt(ready);
        prompt.x = terminal.x;
        prompt.y = terminal.y - terminal.bodyRadius - 14;
        prompt.alpha = ready ? 0.98 : 0.5;
        prompt.style.fill = ready ? 0xf0_d8_ff : 0x8a_a4_ad;
        prompt.style.fontSize = ready ? 15 : 12;
      }
    }

    const ephemeral = state.ephemeralChest;
    if (ephemeral) {
      const ready = isPlayerInEphemeralChestRange(state, ephemeral);
      if (inView(ephemeral.x, ephemeral.y, ephemeral.radius + 28)) {
        drawEphemeralChest(challengeGfx, ephemeral, ready);
        const prompt = ensureChestPromptText(chestPromptIndex);
        prompt.visible = true;
        prompt.text = formatEphemeralChestPrompt(ready);
        prompt.x = ephemeral.x;
        prompt.y = ephemeral.y - ephemeral.radius - 8;
        prompt.alpha = ready ? 0.98 : 0.5;
        prompt.style.fill = ready ? 0xd8_ff_ea : 0x8a_a4_ad;
        prompt.style.fontSize = ready ? 15 : 12;
      }
      if (!(ephemeral.fadeOutMs > 0)) {
        drawChallengeOffscreenArrow(
          challengeGfx,
          ephemeral.x,
          ephemeral.y,
          camX,
          camY,
          viewW,
          viewH,
          1,
          CHALLENGE_CHEST_FRAME_COLOR,
        );
      }
    }

    for (const enemy of state.enemies) {
      if (enemy.defId !== GOLDEN_MOB_ENEMY_ID || enemy.hp <= 0) {
        continue;
      }
      if (!inView(enemy.x, enemy.y, enemy.radius)) {
        drawChallengeOffscreenArrow(
          challengeGfx,
          enemy.x,
          enemy.y,
          camX,
          camY,
          viewW,
          viewH,
          1,
          CHALLENGE_GOLDEN_COLOR,
        );
      }
    }

    const player = state.player;
    const knock = playerHitKnockOffset(state);
    const drawX = player.x + knock.x;
    const drawY = player.y + knock.y;
    if (isJokerOutcomeActive(state, "surpuissance")) {
      const aura = player.radius + 16;
      playerGfx.circle(drawX, drawY, aura);
      playerGfx.fill({ color: SURPUISSANCE_AURA_COLOR, alpha: 0.14 });
      playerGfx.circle(drawX, drawY, aura);
      playerGfx.stroke({ width: 2.2, color: SURPUISSANCE_AURA_CORE, alpha: 0.38 });
    }
    const shield = state.activePerks.find((perk) => perk.id === "bouclier" && perk.remainingMs > 0);
    if (shield) {
      const shieldFade = shield.remainingMs < 1800 ? Math.max(0.28, shield.remainingMs / 1800) : 1;
      const bubble = player.radius + 13 + Math.sin(state.timeMs / 520) * 1.1;
      playerGfx.circle(drawX, drawY, bubble);
      playerGfx.fill({ color: PERK_SHIELD_BUBBLE_COLOR, alpha: 0.12 * shieldFade });
      playerGfx.circle(drawX, drawY, bubble);
      playerGfx.stroke({ width: 2.4, color: PERK_SHIELD_BUBBLE_CORE, alpha: 0.42 * shieldFade });
    }
    for (const ghost of player.dashTrail) {
      const fade = ghost.lifeMs / ghost.maxLifeMs;
      drawChassisBody(playerGfx, chassis.shape, ghost.x, ghost.y, player.radius * (0.55 + 0.35 * fade));
      playerGfx.fill({ color: chassis.color, alpha: 0.12 + 0.28 * fade });
      drawChassisBody(playerGfx, chassis.shape, ghost.x, ghost.y, player.radius * 0.28);
      playerGfx.fill({ color: chassis.accent, alpha: 0.18 + 0.22 * fade });
    }

    const playerColor = player.dashing
      ? 0xb8_f7_ff
      : playerHitColor(chassis.color, player.hitFlashMs);
    const outlinePad = chassis.shape === "circle" ? 5 : 6;
    drawChassisBody(playerGfx, chassis.shape, drawX, drawY, player.radius + outlinePad);
    playerGfx.stroke({
      width: player.dashing ? 3 : 2,
      color: player.dashing ? 0xe8_fb_ff : chassis.color,
      alpha: player.dashing ? 0.72 : chassis.shape === "circle" ? 0.35 : 0.45,
    });
    drawChassisBody(playerGfx, chassis.shape, drawX, drawY, player.radius);
    playerGfx.fill({ color: playerColor, alpha: chassis.shape === "diamond" ? 0.96 : 0.95 });
    if (chassis.shape === "octagon") {
      drawRegularPolygon(playerGfx, drawX, drawY, player.radius * 0.58, 6, -Math.PI / 6);
      playerGfx.fill({ color: chassis.accent, alpha: 0.92 });
      drawOctagon(playerGfx, drawX, drawY, player.radius * 0.28);
      playerGfx.fill({ color: 0xff_e7_b0, alpha: 0.95 });
    } else {
      drawChassisBody(
        playerGfx,
        chassis.shape,
        drawX,
        drawY,
        player.radius * (chassis.shape === "diamond" ? 0.42 : 0.45),
      );
      playerGfx.fill({ color: chassis.accent, alpha: 0.95 });
    }
    if (chassis.shape === "diamond") {
      const spark = 5 + (player.dashing ? 2 : 0);
      playerGfx.moveTo(drawX - spark, drawY - player.radius - 3);
      playerGfx.lineTo(drawX - 1, drawY - player.radius + 4);
      playerGfx.lineTo(drawX + 2, drawY - player.radius - 1);
      playerGfx.lineTo(drawX + spark, drawY - player.radius - 6);
      playerGfx.stroke({ width: 2, color: chassis.accent, alpha: 0.95 });
    }
    playerGfx.moveTo(drawX, drawY);
    playerGfx.lineTo(
      drawX + player.facingX * (player.radius + 8),
      drawY + player.facingY * (player.radius + 8),
    );
    playerGfx.stroke({ width: 2, color: chassis.accent, alpha: 0.9 });

    if (player.dashing) {
      drawChassisBody(
        playerGfx,
        chassis.shape,
        drawX,
        drawY,
        player.radius + (chassis.shape === "circle" ? 10 : 11),
      );
      playerGfx.stroke({ width: 2, color: 0x7a_f0_ff, alpha: 0.62 });
    } else if (player.hitFlashMs > 0) {
      const hitPulse = playerHitFade(player.hitFlashMs);
      drawChassisBody(
        playerGfx,
        chassis.shape,
        drawX,
        drawY,
        player.radius + (chassis.shape === "circle" ? 8 : 9),
      );
      playerGfx.stroke({
        width: 2,
        color: 0xff_4d_6d,
        alpha: 0.34 + 0.38 * hitPulse,
      });
    }

    for (const weapon of state.weapons) {
      if (weapon.kind !== "orbit") {
        continue;
      }
      const droneCount = Math.max(1, Math.floor(weapon.droneCount));
      const neon = overclockNeonStyle(weapon.overclockTier);
      const neonPulseValue = neonPulse(state.timeMs, neon.pulse);
      const droneAccent = overclockNeonAccent(weapon.id, weapon.color);
      playerGfx.circle(player.x, player.y, weapon.orbitRadius);
      playerGfx.stroke({
        width: weapon.overclockTier > 0 ? 1.7 : 1.5,
        color: weapon.overclockTier > 0 ? droneAccent : weapon.color,
        alpha: weapon.overclockTier > 0 ? 0.34 * neonPulseValue : 0.22,
      });

      for (let droneIndex = 0; droneIndex < droneCount; droneIndex += 1) {
        const drone = orbitDronePosition(
          player.x,
          player.y,
          weapon.orbitRadius,
          weapon.orbitAngle,
          droneIndex,
          droneCount,
        );
        const radius = Math.max(4, weapon.droneRadius * surpuissanceSizeFactor(state));
        playerGfx.circle(drone.x, drone.y, radius + 4);
        playerGfx.fill({ color: weapon.color, alpha: 0.22 });
        playerGfx.poly([
          drone.x,
          drone.y - radius,
          drone.x + radius * 0.86,
          drone.y,
          drone.x,
          drone.y + radius,
          drone.x - radius * 0.86,
          drone.y,
        ]);
        playerGfx.fill({ color: weapon.color, alpha: 0.96 });
        playerGfx.circle(drone.x, drone.y, Math.max(2, radius * 0.32));
        playerGfx.fill({ color: 0xf6_e8_ff, alpha: 0.95 });
        if (weapon.overclockTier > 0) {
          playerGfx.circle(drone.x, drone.y, radius + neon.ringPad);
          playerGfx.stroke({
            width: neon.ringWidth,
            color: neon.chromatic ? 0xf6_e8_ff : droneAccent,
            alpha: neon.ringAlpha * neonPulseValue,
          });
          if (neon.chromatic) {
            playerGfx.circle(drone.x, drone.y, radius + neon.ringPad + 1.6);
            playerGfx.stroke({
              width: 1.15,
              color: droneAccent,
              alpha: 0.7 * neonPulseValue,
            });
          }
          playerGfx.circle(drone.x, drone.y, Math.max(2.2, radius * neon.coreScale));
          playerGfx.fill({ color: 0xff_fb_ff, alpha: neon.coreAlpha });
        }
      }
    }

    for (const burst of state.fx) {
      if (!inView(burst.x, burst.y, burst.radius + 48)) {
        continue;
      }
      drawFxRing(fxGfx, burst);
    }

    for (const shard of state.shards) {
      if (!inView(shard.x, shard.y, shard.size + 8)) {
        continue;
      }
      drawDeathShard(fxGfx, shard);
    }

    const popupCount = Math.min(state.popups.length, MAX_COMBAT_POPUPS);
    let popupLabelIndex = 0;
    for (let i = 0; i < popupCount; i += 1) {
      const popup = state.popups[i];
      if (!popup || !inView(popup.x, popup.y, 18)) {
        continue;
      }
      const label = ensurePopupText(popupLabelIndex);
      popupLabelIndex += 1;
      const fade = Math.max(0, popup.lifeMs / Math.max(1, popup.maxLifeMs));
      const exoCue = popup.kind === "exo";
      const hurtCue = popup.kind === "hurt";
      label.visible = true;
      label.text = popupLabel(popup);
      label.x = popup.x;
      label.y = popup.y;
      label.alpha = exoCue ? 0.35 + 0.65 * fade : hurtCue ? 0.4 + 0.6 * fade : 0.25 + 0.75 * fade;
      label.style.fontSize = exoCue ? 20 : hurtCue ? 16 : 13;
      label.style.fontWeight = "700";
      label.style.stroke = { color: 0x07_09_0d, width: exoCue ? 4.5 : hurtCue ? 3.5 : 3 };
      label.style.fill = exoCue ? 0xff_e7_a0 : popupFill(popup);
    }

    const toastCount = Math.min(state.toasts.length, MAX_RUN_TOASTS);
    let toastLabelIndex = 0;
    for (let i = 0; i < toastCount; i += 1) {
      const toast = state.toasts[i];
      if (!toast || !inView(toast.x, toast.y, 24)) {
        continue;
      }
      const label = ensureToastText(toastLabelIndex);
      toastLabelIndex += 1;
      const fade = Math.max(0, toast.lifeMs / Math.max(1, toast.maxLifeMs));
      label.visible = true;
      label.text = toast.text;
      label.x = toast.x;
      label.y = toast.y;
      label.alpha = 0.3 + 0.7 * fade;
    }
  };

  return {
    draw,
    resize(): void {
      app.resize();
    },
    destroy(): void {
      app.destroy(true);
    },
  };
}
