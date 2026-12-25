import { normalize } from "../engine/math";

export interface ViewBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BeamSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function regularPolygonPoints(
  x: number,
  y: number,
  radius: number,
  sides: number,
  rotation: number,
): Array<number> {
  const points: Array<number> = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (i * Math.PI * 2) / sides;
    points.push(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  return points;
}

export function sniperTelegraphBeam(
  originX: number,
  originY: number,
  aimX: number,
  aimY: number,
  fallbackX: number,
  fallbackY: number,
  beamLength: number,
): BeamSegment {
  let dir = normalize(aimX - originX, aimY - originY);
  if (dir.x === 0 && dir.y === 0) {
    dir = normalize(fallbackX - originX, fallbackY - originY);
  }
  if (dir.x === 0 && dir.y === 0) {
    dir = { x: 1, y: 0 };
  }
  const length = Math.max(0, beamLength);
  return {
    x1: originX,
    y1: originY,
    x2: originX + dir.x * length,
    y2: originY + dir.y * length,
  };
}

export function chargeCorridorPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  halfWidth: number,
): Array<number> {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const nx = len > 1e-6 ? -dy / len : 0;
  const ny = len > 1e-6 ? dx / len : 1;
  const ox = nx * halfWidth;
  const oy = ny * halfWidth;
  return [x1 + ox, y1 + oy, x2 + ox, y2 + oy, x2 - ox, y2 - oy, x1 - ox, y1 - oy];
}

export function segmentBoundsIntersectView(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pad: number,
  view: ViewBounds,
): boolean {
  const minX = Math.min(x1, x2) - pad;
  const maxX = Math.max(x1, x2) + pad;
  const minY = Math.min(y1, y2) - pad;
  const maxY = Math.max(y1, y2) + pad;
  return maxX >= view.left && minX <= view.right && maxY >= view.top && minY <= view.bottom;
}
