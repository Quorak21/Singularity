import { describe, expect, it } from "vitest";
import { hidePooledLabels } from "../src/render/overlayLabels";

describe("labels de rendu", () => {
  it("masque les labels même si le pool a un trou après un popup hors champ", () => {
    const first = { visible: true };
    const second = { visible: true };
    const labels: Array<{ visible: boolean } | undefined> = [];
    labels[1] = second;

    expect(() => hidePooledLabels(labels)).not.toThrow();
    expect(labels[0]).toBeUndefined();
    expect(second.visible).toBe(false);

    labels[0] = first;
    hidePooledLabels(labels);
    expect(first.visible).toBe(false);
    expect(second.visible).toBe(false);
  });
});
