import { describe, expect, it } from "vitest";
import { circlesOverlap, circlesSeparate } from "../src/engine/collision";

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
