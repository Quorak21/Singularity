import { describe, expect, it } from "vitest";
import {
  circleHitsSegment,
  circlesOverlap,
  circlesSeparate,
  distPointToSegment,
} from "../src/engine/collision";

describe("collisions circulaires", () => {
  it("détecte un chevauchement", () => {
    expect(circlesOverlap(0, 0, 10, 12, 0, 5)).toBe(true);
  });

  it("considère le contact tangent comme une collision", () => {
    expect(circlesOverlap(0, 0, 10, 20, 0, 10)).toBe(true);
  });

  it("sépare deux cercles trop éloignés", () => {
    expect(circlesOverlap(0, 0, 10, 40, 0, 10)).toBe(false);
    expect(circlesSeparate(0, 0, 10, 40, 0, 10)).toBe(true);
  });
});

describe("collision cercle / segment", () => {
  it("mesure la distance d'un point à un segment", () => {
    expect(distPointToSegment(0, 4, -10, 0, 10, 0)).toBeCloseTo(4);
    expect(distPointToSegment(20, 0, -10, 0, 10, 0)).toBeCloseTo(10);
  });

  it("détecte un cercle sur la ligne et ignore un cercle hors ligne", () => {
    expect(circleHitsSegment(0, 6, 4, -20, 0, 20, 0, 3)).toBe(true);
    expect(circleHitsSegment(0, 20, 4, -20, 0, 20, 0, 3)).toBe(false);
  });
});
