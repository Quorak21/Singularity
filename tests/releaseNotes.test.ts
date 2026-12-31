import { describe, expect, it } from "vitest";
import {
  CHANGELOG,
  GAME_VERSION,
  GAME_VERSION_ITERATION,
  GAME_VERSION_PROD,
  GAME_VERSION_SLICE,
  ROADMAP_MILESTONES,
} from "../src/data";

describe("notes de version", () => {
  it("expose une version, un changelog et une roadmap non vides", () => {
    expect(GAME_VERSION_PROD).toBe(0);
    expect(GAME_VERSION_SLICE).toBe(1);
    expect(GAME_VERSION_ITERATION).toBe(25);
    expect(GAME_VERSION).toBe("0.1.25");
    expect(CHANGELOG.length).toBeGreaterThanOrEqual(5);
    expect(ROADMAP_MILESTONES.length).toBeGreaterThanOrEqual(3);
    for (const entry of [...CHANGELOG, ...ROADMAP_MILESTONES]) {
      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.detail.trim().length).toBeGreaterThan(0);
    }
  });
});
