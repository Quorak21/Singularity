import { describe, expect, it } from "vitest";
import { NANOREPAIR_DROP_CHANCE, NANOREPAIR_HEAL, NANOREPAIR_RADIUS, UPGRADES } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";

function idle() {
  return { x: 0, y: 0 };
}

function killSpawnedEnemy(game: ReturnType<typeof createGame>): void {
  const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
  enemy.hp = 0;
  stepGame(game, idle(), FIXED_DT);
}

describe("Nanoréparation au sol", () => {
  it("n'apparaît pas dans le tirage des upgrades de level-up", () => {
    expect(UPGRADES.some((upgrade) => upgrade.id === "repair")).toBe(false);
    expect(UPGRADES.some((upgrade) => upgrade.name.toLowerCase().includes("nanor"))).toBe(false);

    const game = createGame({ seed: 11, autoSpawn: false });
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);

    expect(game.status).toBe("levelup");
    expect(game.pendingUpgrades.some((upgrade) => upgrade.id === "repair")).toBe(false);
    expect(applyUpgrade(game, "repair")).toBe(false);
  });

  it("peut dropper à la mort d'un ennemi selon la chance configurée", () => {
    expect(NANOREPAIR_DROP_CHANCE).toBeGreaterThan(0);
    expect(NANOREPAIR_DROP_CHANCE).toBeLessThan(1);

    const dropped = createGame({ seed: 21, autoSpawn: false });
    dropped.rng.next = () => 0;
    killSpawnedEnemy(dropped);
    expect(dropped.kills).toBe(1);
    expect(dropped.nanorepairs).toHaveLength(1);
    expect(dropped.nanorepairs[0]?.heal).toBe(NANOREPAIR_HEAL);

    const missed = createGame({ seed: 22, autoSpawn: false });
    missed.rng.next = () => 0.999;
    killSpawnedEnemy(missed);
    expect(missed.kills).toBe(1);
    expect(missed.nanorepairs).toHaveLength(0);
  });

  it("soigne au ramassage sans dépasser maxHp et retire le loot", () => {
    const game = createGame({ seed: 31, autoSpawn: false });
    game.player.hp = 50;
    game.nanorepairs.push({
      id: 70,
      x: 0,
      y: 0,
      heal: NANOREPAIR_HEAL,
      radius: NANOREPAIR_RADIUS,
    });

    stepGame(game, idle(), FIXED_DT);

    expect(game.player.hp).toBe(50 + NANOREPAIR_HEAL);
    expect(game.nanorepairs).toHaveLength(0);
  });

  it("cappe le soin à maxHp", () => {
    const game = createGame({ seed: 32, autoSpawn: false });
    game.player.hp = game.player.maxHp - 8;
    game.nanorepairs.push({
      id: 71,
      x: 0,
      y: 0,
      heal: NANOREPAIR_HEAL,
      radius: NANOREPAIR_RADIUS,
    });

    stepGame(game, idle(), FIXED_DT);

    expect(game.player.hp).toBe(game.player.maxHp);
    expect(game.nanorepairs).toHaveLength(0);
  });
});
