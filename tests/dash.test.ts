import { describe, expect, it } from "vitest";
import { ARENA, DASH } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, resolveDashDirection, spawnEnemy, stepGame } from "../src/engine/simulation";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function finishDash(game: ReturnType<typeof createGame>): void {
  let guard = 0;
  while (game.player.dashing && guard < 30) {
    stepGame(game, idle(), FIXED_DT);
    guard += 1;
  }
}

describe("dash", () => {
  it("résout la direction du mouvement actuel, puis la dernière direction, puis le défaut", () => {
    expect(resolveDashDirection({ x: 0, y: -1 }, 1, 0)).toEqual({ x: 0, y: -1 });
    expect(resolveDashDirection({ x: 0, y: 0 }, -1, 0)).toEqual({ x: -1, y: 0 });
    expect(resolveDashDirection({ x: 0, y: 0 }, 0, 0)).toEqual({
      x: DASH.defaultDirX,
      y: DASH.defaultDirY,
    });
  });

  it("dash dans la direction du mouvement actuel", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    stepGame(game, { x: 0, y: -1, dash: true }, FIXED_DT);

    expect(game.player.dashing).toBe(true);
    expect(game.player.dashDirX).toBeCloseTo(0);
    expect(game.player.dashDirY).toBeCloseTo(-1);
    expect(game.player.y).toBeLessThan(0);
    expect(game.player.x).toBeCloseTo(0);
  });

  it("dash dans la dernière direction non nulle si aucune touche n'est pressée", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    stepGame(game, { x: -1, y: 0 }, FIXED_DT);
    const xAfterMove = game.player.x;

    stepGame(game, idle(true), FIXED_DT);

    expect(game.player.dashing).toBe(true);
    expect(game.player.dashDirX).toBeCloseTo(-1);
    expect(game.player.dashDirY).toBeCloseTo(0);
    expect(game.player.x).toBeLessThan(xAfterMove);
  });

  it("utilise la direction par défaut si aucune direction n'a encore été enregistrée", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    game.player.lastMoveX = 0;
    game.player.lastMoveY = 0;
    game.player.facingX = 0;
    game.player.facingY = 0;

    stepGame(game, idle(true), FIXED_DT);

    expect(game.player.dashing).toBe(true);
    expect(game.player.dashDirX).toBeCloseTo(DASH.defaultDirX);
    expect(game.player.dashDirY).toBeCloseTo(DASH.defaultDirY);
    expect(game.player.x).toBeGreaterThan(0);
  });

  it("bloque un second dash pendant le cooldown puis le réautorise", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);
    expect(game.player.dashCooldownMs).toBeGreaterThan(0);
    expect(game.player.dashCooldownMaxMs).toBe(DASH.cooldownMs);

    finishDash(game);
    expect(game.player.dashing).toBe(false);
    expect(game.player.dashCooldownMs).toBeGreaterThan(0);

    const xBeforeBlocked = game.player.x;
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(false);
    expect(game.player.x - xBeforeBlocked).toBeLessThan(DASH.speed * FIXED_DT * 0.5);

    let guard = 0;
    while (game.player.dashCooldownMs > 0 && guard < 240) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    expect(game.player.dashCooldownMs).toBe(0);
    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.dashing).toBe(true);
  });

  it("rend l'exo-squelette invincible pendant le dash", () => {
    const game = createGame({ seed: 4, autoSpawn: false });
    spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;

    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);

    expect(game.player.dashing).toBe(true);
    expect(game.player.hp).toBe(hp);

    stepGame(game, idle(), FIXED_DT);
    expect(game.player.dashing).toBe(true);
    expect(game.player.hp).toBe(hp);
  });

  it("respecte les bornes de l'arène pendant le dash et le déplacement", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    const maxX = ARENA.halfWidth - game.player.radius;
    game.player.x = maxX - 4;

    stepGame(game, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(game.player.x).toBeLessThanOrEqual(maxX);
    expect(game.player.x).toBeGreaterThanOrEqual(-maxX);

    finishDash(game);
    for (let i = 0; i < 40; i += 1) {
      stepGame(game, { x: 1, y: 0 }, FIXED_DT);
    }
    expect(game.player.x).toBe(maxX);

    const maxY = ARENA.halfHeight - game.player.radius;
    game.player.y = -maxY + 4;
    game.player.dashCooldownMs = 0;
    stepGame(game, { x: 0, y: -1, dash: true }, FIXED_DT);
    expect(game.player.y).toBeGreaterThanOrEqual(-maxY);
  });

  it("ignore le dash hors statut playing", () => {
    const levelUp = createGame({ seed: 3, autoSpawn: false });
    levelUp.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(levelUp, idle(), FIXED_DT);
    expect(levelUp.status).toBe("levelup");

    const x = levelUp.player.x;
    stepGame(levelUp, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(levelUp.player.dashing).toBe(false);
    expect(levelUp.player.x).toBe(x);

    const over = createGame({ seed: 4, autoSpawn: false });
    over.status = "gameover";
    stepGame(over, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(over.player.dashing).toBe(false);
    expect(over.player.x).toBe(0);

    const victory = createGame({ seed: 5, autoSpawn: false });
    victory.status = "victory";
    stepGame(victory, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(victory.player.dashing).toBe(false);
    expect(victory.player.x).toBe(0);
  });
});
