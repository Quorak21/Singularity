import { describe, expect, it } from "vitest";
import { createKeyboardController } from "../src/engine/input";
import type { KeyboardEventLike, KeyboardTarget } from "../src/engine/input";

function createFakeTarget(): {
  target: KeyboardTarget;
  emit: (type: string, event?: KeyboardEventLike) => void;
} {
  const listeners = new Map<string, Set<(event: KeyboardEventLike) => void>>();
  const emptyEvent: KeyboardEventLike = {
    code: "",
    key: "",
    repeat: false,
    preventDefault(): void {
      return;
    },
  };

  const target: KeyboardTarget = {
    addEventListener(type, listener): void {
      const set = listeners.get(type) ?? new Set();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener): void {
      listeners.get(type)?.delete(listener);
    },
  };

  return {
    target,
    emit(type, event = emptyEvent): void {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
  };
}

function keyEvent(code: string, key: string): KeyboardEventLike {
  return {
    code,
    key,
    repeat: false,
    preventDefault(): void {
      return;
    },
  };
}

describe("saisie clavier", () => {
  it("enregistre E en pendingInteract puis le consomme une seule fois", () => {
    const fake = createFakeTarget();
    const keyboard = createKeyboardController(fake.target);
    fake.emit("keydown", keyEvent("KeyE", "e"));
    expect(keyboard.consumeInteract()).toBe(true);
    expect(keyboard.consumeInteract()).toBe(false);
    keyboard.dispose();
  });

  it("n'avale Tab que pendant une run active", () => {
    const fake = createFakeTarget();
    const keyboard = createKeyboardController(fake.target);
    let prevented = false;
    fake.emit("keydown", {
      code: "Tab",
      key: "Tab",
      repeat: false,
      preventDefault(): void {
        prevented = true;
      },
    });
    expect(prevented).toBe(false);
    expect(keyboard.consumePause()).toBe(false);

    keyboard.setRunActive(true);
    fake.emit("keydown", {
      code: "Tab",
      key: "Tab",
      repeat: false,
      preventDefault(): void {
        prevented = true;
      },
    });
    expect(prevented).toBe(true);
    expect(keyboard.consumePause()).toBe(true);
    keyboard.dispose();
  });

  it("reset pendingInteract au blur, comme les autres inputs en attente", () => {
    const fake = createFakeTarget();
    const keyboard = createKeyboardController(fake.target);
    fake.emit("keydown", keyEvent("KeyE", "e"));
    fake.emit("keydown", keyEvent("ShiftLeft", "Shift"));
    fake.emit("blur");
    expect(keyboard.consumeInteract()).toBe(false);
    expect(keyboard.consumeDash()).toBe(false);
    keyboard.dispose();
  });
});
