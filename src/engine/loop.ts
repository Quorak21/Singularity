export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

export interface GameLoop {
  start: () => void;
  stop: () => void;
}

export function createGameLoop(
  onTick: (dt: number) => void,
  onFrame: (alpha: number) => void,
): GameLoop {
  let running = false;
  let raf = 0;
  let last = 0;
  let accumulator = 0;

  const frame = (now: number): void => {
    if (!running) {
      return;
    }
    if (last === 0) {
      last = now;
    }
    let dt = (now - last) / 1000;
    last = now;
    if (dt > MAX_FRAME_DT) {
      dt = MAX_FRAME_DT;
    }
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      onTick(FIXED_DT);
      accumulator -= FIXED_DT;
    }
    onFrame(accumulator / FIXED_DT);
    raf = requestAnimationFrame(frame);
  };

  return {
    start(): void {
      if (running) {
        return;
      }
      running = true;
      last = 0;
      accumulator = 0;
      raf = requestAnimationFrame(frame);
    },
    stop(): void {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
