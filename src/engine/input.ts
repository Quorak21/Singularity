export interface MoveInput {
  x: number;
  y: number;
  dash?: boolean;
}

const UP_CODES = new Set(["KeyW", "KeyZ", "ArrowUp"]);
const DOWN_CODES = new Set(["KeyS", "ArrowDown"]);
const LEFT_CODES = new Set(["KeyA", "KeyQ", "ArrowLeft"]);
const RIGHT_CODES = new Set(["KeyD", "ArrowRight"]);

const UP_KEYS = new Set(["w", "z", "arrowup"]);
const DOWN_KEYS = new Set(["s", "arrowdown"]);
const LEFT_KEYS = new Set(["a", "q", "arrowleft"]);
const RIGHT_KEYS = new Set(["d", "arrowright"]);

export interface KeyboardController {
  getMove: () => MoveInput;
  consumeChoice: () => number | null;
  consumeDash: () => boolean;
  consumePause: () => boolean;
  consumeEscape: () => boolean;
  resetPendingDash: () => void;
  dispose: () => void;
}

export function createKeyboardController(target: Window = window): KeyboardController {
  const pressed = new Set<string>();
  let pendingChoice: number | null = null;
  let pendingDash = false;
  let pendingPause = false;
  let pendingEscape = false;

  const onKeyDown = (event: KeyboardEvent): void => {
    pressed.add(event.code);
    pressed.add(event.key.toLowerCase());

    if (event.key === "1" || event.code === "Digit1" || event.code === "Numpad1") {
      pendingChoice = 0;
    } else if (event.key === "2" || event.code === "Digit2" || event.code === "Numpad2") {
      pendingChoice = 1;
    } else if (event.key === "3" || event.code === "Digit3" || event.code === "Numpad3") {
      pendingChoice = 2;
    }

    if (event.code === "ShiftLeft" && !event.repeat) {
      pendingDash = true;
      event.preventDefault();
    }

    if (event.code === "Tab" || event.key === "Tab") {
      event.preventDefault();
      if (!event.repeat) {
        pendingPause = true;
      }
    }

    if ((event.code === "Escape" || event.key === "Escape") && !event.repeat) {
      pendingEscape = true;
    }

    if (
      UP_CODES.has(event.code) ||
      DOWN_CODES.has(event.code) ||
      LEFT_CODES.has(event.code) ||
      RIGHT_CODES.has(event.code)
    ) {
      event.preventDefault();
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressed.delete(event.code);
    pressed.delete(event.key.toLowerCase());
  };

  const onBlur = (): void => {
    pressed.clear();
    pendingChoice = null;
    pendingDash = false;
    pendingPause = false;
    pendingEscape = false;
  };

  target.addEventListener("keydown", onKeyDown);
  target.addEventListener("keyup", onKeyUp);
  target.addEventListener("blur", onBlur);

  const isDown = (codes: Set<string>, keys: Set<string>): boolean => {
    for (const code of codes) {
      if (pressed.has(code)) {
        return true;
      }
    }
    for (const key of keys) {
      if (pressed.has(key)) {
        return true;
      }
    }
    return false;
  };

  return {
    getMove(): MoveInput {
      const x = (isDown(RIGHT_CODES, RIGHT_KEYS) ? 1 : 0) - (isDown(LEFT_CODES, LEFT_KEYS) ? 1 : 0);
      const y = (isDown(DOWN_CODES, DOWN_KEYS) ? 1 : 0) - (isDown(UP_CODES, UP_KEYS) ? 1 : 0);
      return { x, y };
    },
    consumeChoice(): number | null {
      const choice = pendingChoice;
      pendingChoice = null;
      return choice;
    },
    consumeDash(): boolean {
      const dash = pendingDash;
      pendingDash = false;
      return dash;
    },
    consumePause(): boolean {
      const pause = pendingPause;
      pendingPause = false;
      return pause;
    },
    consumeEscape(): boolean {
      const escape = pendingEscape;
      pendingEscape = false;
      return escape;
    },
    resetPendingDash(): void {
      pendingDash = false;
    },
    dispose(): void {
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("blur", onBlur);
    },
  };
}
