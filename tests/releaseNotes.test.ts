import { describe, expect, it } from "vitest";
import { CHANGELOG, GAME_VERSION, ROADMAP_MILESTONES } from "../src/data";

describe("notes de version", () => {
  it("expose une version, un changelog et une roadmap non vides", () => {
    expect(GAME_VERSION).toBe("0.0.24");
    expect(CHANGELOG.length).toBeGreaterThanOrEqual(5);
    expect(ROADMAP_MILESTONES.length).toBeGreaterThanOrEqual(4);
    for (const entry of [...CHANGELOG, ...ROADMAP_MILESTONES]) {
      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.detail.trim().length).toBeGreaterThan(0);
    }
  });
});
