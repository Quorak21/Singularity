import { describe, expect, it } from "vitest";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import { FIXED_DT } from "../src/engine/loop";

function idle() {
  return { x: 0, y: 0 };
}

describe("simulation Slice 0", () => {
  it("déplace le joueur selon l'input", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    stepGame(game, { x: 1, y: 0 }, FIXED_DT);
    expect(game.player.x).toBeGreaterThan(0);
    expect(game.player.y).toBe(0);
  });

  it("fait poursuivre le joueur par un ennemi", () => {
    const game = createGame({ seed: 1, autoSpawn: false });
    const enemy = spawnEnemy(game, "scrapDrone", 120, 0);
    const before = enemy.x;
    stepGame(game, idle(), FIXED_DT);
    expect(enemy.x).toBeLessThan(before);
  });

  it("auto-fire, touche l'ennemi et peut le tuer", () => {
    const game = createGame({ seed: 2, autoSpawn: false });
    spawnEnemy(game, "scrapDrone", 90, 0);

    for (let i = 0; i < 180; i += 1) {
      stepGame(game, idle(), FIXED_DT);
      if (game.kills > 0) {
        break;
      }
    }

    expect(game.kills).toBe(1);
    expect(game.gems.length + game.xp).toBeGreaterThan(0);
  });

  it("collecte une gemme, gagne de l'XP et propose 3 upgrades au level-up", () => {
    const game = createGame({ seed: 3, autoSpawn: false });
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);

    expect(game.level).toBe(2);
    expect(game.status).toBe("levelup");
    expect(game.pendingUpgrades).toHaveLength(3);
    expect(game.pendingUpgrades.some((choice) => choice.kind === "weapon")).toBe(true);

    const choice = game.pendingUpgrades[0];
    expect(choice).toBeDefined();
    if (!choice) {
      return;
    }
    expect(applyUpgrade(game, choice.id)).toBe(true);
    expect(game.status).toBe("playing");
  });

  it("inflige des dégâts de contact puis termine la run à 0 PV", () => {
    const game = createGame({ seed: 4, autoSpawn: false });
    game.player.hp = 25;
    spawnEnemy(game, "scrapDrone", 0, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBeLessThan(25);
    expect(game.status).toBe("playing");

    const enemy = game.enemies[0];
    if (enemy) {
      enemy.contactCooldownMs = 0;
    }
    game.player.hp = 5;
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("gameover");
    expect(game.player.hp).toBe(0);
  });

  it("gèle les FX pendant le level-up", () => {
    const game = createGame({ seed: 5, autoSpawn: false });
    game.fx.push({
      id: 7,
      x: 0,
      y: 0,
      lifeMs: 200,
      maxLifeMs: 200,
      kind: "hit",
      radius: 10,
      color: 0xff_4d_6d,
      dirX: 0,
      dirY: 0,
    });
    game.popups.push({
      id: 8,
      x: 4,
      y: -6,
      value: 16,
      lifeMs: 400,
      maxLifeMs: 450,
      kind: "damage",
    });
    game.cameraShake.remainingMs = 90;
    game.cameraShake.amplitude = 3.5;
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("levelup");
    const frozen = game.fx[0]?.lifeMs;
    const frozenPopup = game.popups[0]?.lifeMs;
    const frozenShake = game.cameraShake.remainingMs;
    expect(frozen).toBeDefined();
    stepGame(game, idle(), FIXED_DT);
    expect(game.fx[0]?.lifeMs).toBe(frozen);
    expect(game.popups[0]?.lifeMs).toBe(frozenPopup);
    expect(game.cameraShake.remainingMs).toBe(frozenShake);
  });
});
