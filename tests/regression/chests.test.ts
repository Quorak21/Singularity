import { describe, expect, it } from "vitest";
import { SCRAP_CHEST_INTERACT_RADIUS } from "../../src/data";
import { FIXED_DT } from "../../src/engine/loop";
import { createGame, stepGame } from "../../src/engine/simulation";
import type { GameState, ObstacleState } from "../../src/engine/types";

function idle(interact = false) {
  return { x: 0, y: 0, dash: false, interact };
}

function wall(x: number, y: number, halfWidth = 22, halfHeight = 80): ObstacleState {
  return { id: 77, kind: "wall", x, y, halfWidth, halfHeight };
}

function isolate(game: GameState): void {
  game.weapons = [];
  game.autoSpawn = false;
  game.obstacles = [];
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

describe("coffres et obstacles", () => {
  it("n'ouvre pas un coffre à Scraps à travers un obstacle", () => {
    const game = createGame({ seed: 3002, autoSpawn: false });
    isolate(game);
    const chest = game.chests[0];
    expect(chest).toBeDefined();
    if (!chest) {
      return;
    }
    game.player.x = chest.x - 40;
    game.player.y = chest.y;
    game.obstacles = [wall(chest.x - 20, chest.y, 8, 36)];
    game.scraps = 25;
    const reach = game.player.radius + SCRAP_CHEST_INTERACT_RADIUS + chest.radius;
    expect(Math.hypot(game.player.x - chest.x, game.player.y - chest.y)).toBeLessThan(reach);
    stepGame(game, idle(true), FIXED_DT);
    expect(game.chestsOpened).toBe(0);
    expect(game.scraps).toBe(25);
  });
});
