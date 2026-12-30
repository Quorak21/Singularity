export const RESET_CONFIRM_DELAY_MS = 600;

export type ResetConfirmResult = "armed" | "ignored" | "confirmed";

export interface ResetConfirmState {
  armed: boolean;
  armedAt: number;
}

export function createResetConfirmState(): ResetConfirmState {
  return { armed: false, armedAt: 0 };
}

export function disarmResetConfirm(state: ResetConfirmState): void {
  state.armed = false;
  state.armedAt = 0;
}

/** Premier clic arme ; le second clic distinct après 600 ms confirme. */
export function advanceResetConfirm(
  state: ResetConfirmState,
  now: number,
  clickDetail: number,
): ResetConfirmResult {
  if (!state.armed) {
    state.armed = true;
    state.armedAt = now;
    return "armed";
  }
  if (clickDetail > 1 || now - state.armedAt < RESET_CONFIRM_DELAY_MS) {
    return "ignored";
  }
  disarmResetConfirm(state);
  return "confirmed";
}
