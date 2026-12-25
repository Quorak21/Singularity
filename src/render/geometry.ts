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
