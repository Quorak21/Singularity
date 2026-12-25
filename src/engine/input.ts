export interface MoveInput {
  x: number;
  y: number;
  dash?: boolean;
  interact?: boolean;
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
  consumeInteract: () => boolean;
  consumePause: () => boolean;
  consumeEscape: () => boolean;
  resetPendingDash: () => void;
  resetPendingInteract: () => void;
  setRunActive: (active: boolean) => void;
  dispose: () => void;
}

export interface KeyboardEventLike {
  code: string;
  key: string;
  repeat: boolean;
  preventDefault: () => void;
}

export interface KeyboardTarget {
  addEventListener: (type: string, listener: (event: KeyboardEventLike) => void) => void;
  removeEventListener: (type: string, listener: (event: KeyboardEventLike) => void) => void;
}

function isKeyboardEventLike(event: Event): event is Event & KeyboardEventLike {
  return "code" in event && "key" in event && "repeat" in event;
}

function toKeyboardEventLike(event: Event): KeyboardEventLike {
  if (isKeyboardEventLike(event)) {
    return event;
  }
  return {
    code: "",
    key: "",
    repeat: false,
    preventDefault(): void {
      event.preventDefault();
    },
  };
}

function browserKeyboardTarget(): KeyboardTarget {
  const wrappers = new Map<(event: KeyboardEventLike) => void, (event: Event) => void>();
  return {
    addEventListener(type, listener): void {
      const wrapped = (event: Event): void => {
        listener(toKeyboardEventLike(event));
      };
      wrappers.set(listener, wrapped);
      window.addEventListener(type, wrapped);
    },
    removeEventListener(type, listener): void {
      const wrapped = wrappers.get(listener);
      if (!wrapped) {
        return;
      }
      window.removeEventListener(type, wrapped);
      wrappers.delete(listener);
    },
  };
}

export function createKeyboardController(target: KeyboardTarget = browserKeyboardTarget()): KeyboardController {
  const pressed = new Set<string>();
  let pendingChoice: number | null = null;
  let pendingDash = false;
  let pendingInteract = false;
  let pendingPause = false;
  let pendingEscape = false;
  let runActive = false;

  const onKeyDown = (event: KeyboardEventLike): void => {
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

    if ((event.code === "KeyE" || event.key.toLowerCase() === "e") && !event.repeat) {
      pendingInteract = true;
    }

    if (event.code === "Tab" || event.key === "Tab") {
      if (runActive) {
        event.preventDefault();
        if (!event.repeat) {
          pendingPause = true;
        }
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

  const onKeyUp = (event: KeyboardEventLike): void => {
    pressed.delete(event.code);
    pressed.delete(event.key.toLowerCase());
  };

  const onBlur = (_event: KeyboardEventLike): void => {
    pressed.clear();
    pendingChoice = null;
    pendingDash = false;
    pendingInteract = false;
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
    consumeInteract(): boolean {
      const interact = pendingInteract;
      pendingInteract = false;
      return interact;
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
    resetPendingInteract(): void {
      pendingInteract = false;
    },
    setRunActive(active: boolean): void {
      runActive = active;
      if (!active) {
        pendingPause = false;
      }
    },
    dispose(): void {
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("blur", onBlur);
    },
  };
}
