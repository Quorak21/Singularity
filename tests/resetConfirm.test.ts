import { describe, expect, it } from "vitest";
import {
  RESET_CONFIRM_DELAY_MS,
  advanceResetConfirm,
  createResetConfirmState,
  disarmResetConfirm,
} from "../src/ui/resetConfirm";

describe("confirmation de remise à zéro", () => {
  it("n'efface rien au premier clic", () => {
    const state = createResetConfirmState();
    expect(advanceResetConfirm(state, 1000, 1)).toBe("armed");
    expect(state.armed).toBe(true);
  });

  it("ignore le second clic d'un double-clic", () => {
    const state = createResetConfirmState();
    expect(advanceResetConfirm(state, 1000, 1)).toBe("armed");
    expect(advanceResetConfirm(state, 1050, 2)).toBe("ignored");
    expect(state.armed).toBe(true);
  });

  it("ignore un second clic trop rapide", () => {
    const state = createResetConfirmState();
    advanceResetConfirm(state, 1000, 1);
    expect(advanceResetConfirm(state, 1000 + RESET_CONFIRM_DELAY_MS - 1, 1)).toBe("ignored");
    expect(state.armed).toBe(true);
  });

  it("confirme seulement après un second clic distinct", () => {
    const state = createResetConfirmState();
    advanceResetConfirm(state, 1000, 1);
    expect(advanceResetConfirm(state, 1000 + RESET_CONFIRM_DELAY_MS, 1)).toBe("confirmed");
    expect(state.armed).toBe(false);
  });

  it("le clavier (detail 0) confirme aussi après le délai", () => {
    const state = createResetConfirmState();
    advanceResetConfirm(state, 2000, 0);
    expect(advanceResetConfirm(state, 2000 + RESET_CONFIRM_DELAY_MS, 0)).toBe("confirmed");
  });

  it("un désarmement annule la confirmation", () => {
    const state = createResetConfirmState();
    advanceResetConfirm(state, 1000, 1);
    disarmResetConfirm(state);
    expect(advanceResetConfirm(state, 2000, 1)).toBe("armed");
  });
});
