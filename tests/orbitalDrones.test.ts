import { describe, expect, it } from "vitest";
import {
  MAX_EQUIPPED_WEAPONS,
  RARITIES,
  RARITY_ORDER,
  WEAPON_SELECT_ORDER,
  WEAPON_UPGRADE_POOLS,
  WEAPONS,
} from "../src/data";
import type { LevelUpChoice, RarityId } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { orbitDronePosition } from "../src/engine/orbit";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function dronesOf(game: GameState) {
  const weapon = game.weapons.find((entry) => entry.id === "orbitalDrones");
  expect(weapon).toBeDefined();
  if (!weapon) {
    throw new Error("Drones Orbitaux manquants");
  }
  return weapon;
}

function offerAndApply(game: GameState, choice: LevelUpChoice): boolean {
  game.status = "levelup";
  game.pendingLevelUps = Math.max(1, game.pendingLevelUps);
  game.pendingUpgrades = [choice];
  return applyUpgrade(game, choice.id);
}

describe("Drones Orbitaux", () => {
  it("démarre avec 2 drones sur le rayon d'orbite", () => {
    const game = createGame({ seed: 41, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    expect(WEAPONS.orbitalDrones?.kind).toBe("orbit");
    expect(weapon.droneCount).toBe(2);
    expect(weapon.orbitRadius).toBe(70);
    expect(weapon.damage).toBe(16);

    const first = orbitDronePosition(0, 0, weapon.orbitRadius, weapon.orbitAngle, 0, weapon.droneCount);
    const second = orbitDronePosition(0, 0, weapon.orbitRadius, weapon.orbitAngle, 1, weapon.droneCount);
    expect(Math.hypot(first.x, first.y)).toBeCloseTo(weapon.orbitRadius);
    expect(Math.hypot(second.x, second.y)).toBeCloseTo(weapon.orbitRadius);
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThan(weapon.orbitRadius);
  });

  it("fait tourner les drones autour du joueur", () => {
    const game = createGame({ seed: 42, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    const before = orbitDronePosition(
      game.player.x,
      game.player.y,
      weapon.orbitRadius,
      weapon.orbitAngle,
      0,
      weapon.droneCount,
    );

    for (let i = 0; i < 20; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const after = orbitDronePosition(
      game.player.x,
      game.player.y,
      weapon.orbitRadius,
      weapon.orbitAngle,
      0,
      weapon.droneCount,
    );
    expect(weapon.orbitAngle).toBeGreaterThan(0);
    expect(Math.hypot(after.x - game.player.x, after.y - game.player.y)).toBeCloseTo(weapon.orbitRadius);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(4);
  });

  it("inflige des dégâts de contact puis respecte le cooldown par ennemi", () => {
    const game = createGame({ seed: 43, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    weapon.rotationSpeed = 0;
    weapon.knockback = 0;
    const drone = orbitDronePosition(0, 0, weapon.orbitRadius, 0, 0, weapon.droneCount);
    const enemy = spawnEnemy(game, "scrapDrone", drone.x, drone.y);
    enemy.moveSpeed = 0;
    enemy.hp = 80;
    enemy.maxHp = 80;

    stepGame(game, idle(), FIXED_DT);
    expect(enemy.hp).toBe(80 - weapon.damage);

    stepGame(game, idle(), FIXED_DT);
    expect(enemy.hp).toBe(80 - weapon.damage);

    let guard = 0;
    while (enemy.hp === 80 - weapon.damage && guard < 40) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }
    expect(enemy.hp).toBe(80 - weapon.damage * 2);
    expect(guard * FIXED_DT * 1000).toBeGreaterThanOrEqual(weapon.hitCooldownMs - 20);
  });

  it("peut toucher un ennemi qui traverse l'orbite", () => {
    const game = createGame({ seed: 50, autoSpawn: false, weaponId: "orbitalDrones" });
    game.player.hp = 400;
    game.player.maxHp = 400;
    const enemy = spawnEnemy(game, "scrapDrone", 160, 0);
    enemy.hp = 80;
    enemy.maxHp = 80;

    let guard = 0;
    while (enemy.hp === 80 && game.enemies.includes(enemy) && guard < 360) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    expect(enemy.hp < 80 || game.kills > 0).toBe(true);
  });

  it("tue un ennemi après deux contacts, grâce au cooldown", () => {
    const game = createGame({ seed: 51, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    weapon.rotationSpeed = 0;
    weapon.knockback = 0;
    const drone = orbitDronePosition(0, 0, weapon.orbitRadius, 0, 0, weapon.droneCount);
    const enemy = spawnEnemy(game, "scrapDrone", drone.x, drone.y);
    enemy.moveSpeed = 0;

    let guard = 0;
    while (game.kills === 0 && guard < 90) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    expect(game.kills).toBe(1);
  });

  it("repousse légèrement l'ennemi touché par un drone", () => {
    const game = createGame({ seed: 52, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    weapon.rotationSpeed = 0;
    expect(weapon.knockback).toBeGreaterThan(0);
    const drone = orbitDronePosition(0, 0, weapon.orbitRadius, 0, 0, weapon.droneCount);
    const enemy = spawnEnemy(game, "scrapDrone", drone.x, drone.y);
    enemy.moveSpeed = 0;
    enemy.hp = 80;
    enemy.maxHp = 80;
    const before = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);

    stepGame(game, idle(), FIXED_DT);

    const after = Math.hypot(enemy.x - game.player.x, enemy.y - game.player.y);
    expect(enemy.hp).toBe(80 - weapon.damage);
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBeGreaterThan(4);
    expect(after - before).toBeLessThan(20);
  });

  it("laisse un ennemi se faufiler entre les drones sans former de barrière", () => {
    const game = createGame({ seed: 44, autoSpawn: false, weaponId: "orbitalDrones" });
    const weapon = dronesOf(game);
    weapon.rotationSpeed = 0;
    const gapEnemy = spawnEnemy(game, "scrapDrone", 0, weapon.orbitRadius);
    gapEnemy.moveSpeed = 0;
    const hp = gapEnemy.hp;

    stepGame(game, idle(), FIXED_DT);
    expect(gapEnemy.hp).toBe(hp);

    const innerEnemy = spawnEnemy(game, "scrapDrone", 0, 0);
    innerEnemy.moveSpeed = 0;
    const innerHp = innerEnemy.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(innerEnemy.hp).toBe(innerHp);
  });

  it("fige le pool d'upgrades par rareté", () => {
    const pool = WEAPON_UPGRADE_POOLS.orbitalDrones;
    expect(pool).toBeDefined();
    if (!pool) {
      return;
    }

    const expected: Record<RarityId, Array<{ stat: string; amount: number }>> = {
      ordinary: [{ stat: "damage", amount: 3 }],
      common: [
        { stat: "damage", amount: 4 },
        { stat: "orbitRadius", amount: 12 },
        { stat: "rotationSpeed", amount: 0.1 },
      ],
      rare: [
        { stat: "damage", amount: 6 },
        { stat: "orbitRadius", amount: 16 },
        { stat: "rotationSpeed", amount: 0.15 },
        { stat: "droneCount", amount: 1 },
      ],
      epic: [
        { stat: "damage", amount: 8 },
        { stat: "orbitRadius", amount: 22 },
        { stat: "rotationSpeed", amount: 0.2 },
        { stat: "droneCount", amount: 1 },
        { stat: "droneSize", amount: 3 },
      ],
      legendary: [
        { stat: "damage", amount: 12 },
        { stat: "orbitRadius", amount: 28 },
        { stat: "rotationSpeed", amount: 0.25 },
        { stat: "droneCount", amount: 2 },
        { stat: "droneSize", amount: 4 },
      ],
    };

    for (const rarity of RARITY_ORDER) {
      expect(pool.byRarity[rarity]).toHaveLength(expected[rarity].length);
      expect(RARITIES[rarity].bonusCount).toBeGreaterThan(0);
      for (const option of expected[rarity]) {
        expect(
          pool.byRarity[rarity].some((entry) => entry.stat === option.stat && entry.amount === option.amount),
        ).toBe(true);
      }
    }
  });

  it("applique un upgrade de drones sans toucher une autre arme", () => {
    const game = createGame({ seed: 45, autoSpawn: false, weaponId: "orbitalDrones" });
    expect(
      offerAndApply(game, {
        id: "equip-pulse",
        kind: "weapon",
        name: "Impulsion",
        description: "",
        pieceKind: "weapon",
        pieceId: "pulse",
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      }),
    ).toBe(true);

    const pulse = game.weapons.find((weapon) => weapon.id === "pulse");
    expect(pulse).toBeDefined();
    const dronesBefore = { ...dronesOf(game) };
    const pulseDamage = pulse?.damage ?? 0;

    expect(
      offerAndApply(game, {
        id: "upgrade-drones-test",
        kind: "weapon-upgrade",
        name: "Drones Orbitaux",
        description: "",
        pieceKind: "weapon",
        pieceId: "orbitalDrones",
        rarity: "epic",
        fromLevel: 1,
        toLevel: 2,
        effects: [
          { stat: "droneCount", amount: 1, mode: "flat" },
          { stat: "droneSize", amount: 3, mode: "flat" },
        ],
      }),
    ).toBe(true);

    expect(dronesOf(game).droneCount).toBe(dronesBefore.droneCount + 1);
    expect(dronesOf(game).droneRadius).toBe(dronesBefore.droneRadius + 3);
    expect(dronesOf(game).level).toBe(2);
    expect(pulse?.damage).toBe(pulseDamage);
  });
});

describe("pool de 3 armes et arme de départ", () => {
  it("expose 3 armes et conserve le plafond de 2 en run", () => {
    expect(Object.keys(WEAPONS)).toEqual(["pulse", "teslaArc", "orbitalDrones"]);
    expect(WEAPON_SELECT_ORDER).toEqual(["pulse", "teslaArc", "orbitalDrones"]);
    expect(MAX_EQUIPPED_WEAPONS).toBe(2);
  });

  it("démarre avec l'arme choisie", () => {
    const pulse = createGame({ seed: 46, autoSpawn: false, weaponId: "pulse" });
    const tesla = createGame({ seed: 47, autoSpawn: false, weaponId: "teslaArc" });
    const drones = createGame({ seed: 48, autoSpawn: false, weaponId: "orbitalDrones" });
    expect(pulse.weapons.map((weapon) => weapon.id)).toEqual(["pulse"]);
    expect(tesla.weapons.map((weapon) => weapon.id)).toEqual(["teslaArc"]);
    expect(drones.weapons.map((weapon) => weapon.id)).toEqual(["orbitalDrones"]);
  });

  it("peut débloquer l'une des 2 autres armes tant qu'un slot est libre", () => {
    const game = createGame({ seed: 49, autoSpawn: false, weaponId: "orbitalDrones" });
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);

    expect(game.status).toBe("levelup");
    const offer = game.pendingUpgrades.find((choice) => choice.kind === "weapon");
    expect(offer).toBeDefined();
    expect(["pulse", "teslaArc"]).toContain(offer?.pieceId);
    if (!offer) {
      return;
    }
    expect(applyUpgrade(game, offer.id)).toBe(true);
    expect(game.weapons).toHaveLength(2);
    expect(game.weapons[0]?.id).toBe("orbitalDrones");
  });
});
