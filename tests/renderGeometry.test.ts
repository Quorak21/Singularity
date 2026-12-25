import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import {
  chargeCorridorPoints,
  regularPolygonPoints,
  segmentBoundsIntersectView,
  sniperTelegraphBeam,
} from "../src/render/geometry";

describe("géométrie de rendu", () => {
  it("alloue un polygone distinct à chaque appel, sans réutiliser de tableau mutable", () => {
    const first = regularPolygonPoints(0, 0, 10, 6, -Math.PI / 2);
    const second = regularPolygonPoints(40, 12, 7, 6, -Math.PI / 2);
    expect(first).not.toBe(second);
    expect(first).toHaveLength(12);
    expect(second).toHaveLength(12);
    expect(first[0]).toBeCloseTo(0);
    expect(first[1]).toBeCloseTo(-10);
    const snapshot = [...first];
    regularPolygonPoints(80, 80, 16, 8, -Math.PI / 8);
    expect(first).toEqual(snapshot);
    expect(second[0]).not.toBeCloseTo(first[0] ?? 0);
  });

  it("annonce le télégraphe Sniper sur la longueur fixe du laser, même si le joueur s'éloigne", () => {
    const laser = ENEMIES.sniper?.laser;
    expect(laser).toBeDefined();
    if (!laser) {
      return;
    }

    const near = sniperTelegraphBeam(0, 0, 120, 0, 120, 0, laser.beamLength);
    const far = sniperTelegraphBeam(0, 0, 640, 0, 640, 0, laser.beamLength);
    expect(Math.hypot(near.x2 - near.x1, near.y2 - near.y1)).toBeCloseTo(laser.beamLength);
    expect(Math.hypot(far.x2 - far.x1, far.y2 - far.y1)).toBeCloseTo(laser.beamLength);
    expect(near.x2).toBeCloseTo(laser.beamLength);
    expect(far.x2).toBeCloseTo(laser.beamLength);
    expect(near.x2).toBeCloseTo(far.x2);
  });

  it("replie la direction du télégraphe si la visée a une longueur nulle", () => {
    const fallback = sniperTelegraphBeam(10, 20, 10, 20, 10, 80, 100);
    expect(fallback.x2).toBeCloseTo(10);
    expect(fallback.y2).toBeCloseTo(120);

    const degenerate = sniperTelegraphBeam(4, 4, 4, 4, 4, 4, 50);
    expect(degenerate.x2).toBeCloseTo(54);
    expect(degenerate.y2).toBeCloseTo(4);
  });

  it("garde visible le faisceau d'un Sniper hors écran s'il traverse la vue", () => {
    const view = { left: -100, right: 100, top: -80, bottom: 80 };
    expect(segmentBoundsIntersectView(-400, 0, 580, 0, 8, view)).toBe(true);
    expect(segmentBoundsIntersectView(-400, 200, -220, 200, 8, view)).toBe(false);
  });

  it("alloue un couloir de charge distinct à chaque polygone", () => {
    const first = chargeCorridorPoints(0, 0, 420, 0, 40);
    const second = chargeCorridorPoints(10, 10, 430, 10, 40);
    expect(first).not.toBe(second);
    expect(first).toHaveLength(8);
    expect(first[1]).toBeCloseTo(40);
    expect(first[3]).toBeCloseTo(40);
  });
});
