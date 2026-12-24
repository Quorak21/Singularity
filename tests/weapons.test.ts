import { describe, expect, it } from "vitest";
import { WEAPONS, getExoskeletonSlotCap } from "../src/data";
import type { LevelUpChoice } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function pulseOf(game: GameState) {
  const weapon = game.weapons.find((entry) => entry.id === "pulse");
  expect(weapon).toBeDefined();
  if (!weapon) {
    throw new Error("Impulsion manquante");
  }
  return weapon;
}

function teslaOf(game: GameState) {
  const weapon = game.weapons.find((entry) => entry.id === "teslaArc");
  expect(weapon).toBeDefined();
  if (!weapon) {
    throw new Error("Arc Tesla manquant");
  }
  return weapon;
}

function offerAndApply(game: GameState, choice: LevelUpChoice): boolean {
  game.status = "levelup";
  game.pendingLevelUps = Math.max(1, game.pendingLevelUps);
  game.pendingUpgrades = [choice];
  return applyUpgrade(game, choice.id);
}

function teslaOffer(): LevelUpChoice {
  return {
    id: "equip-teslaArc",
    kind: "weapon",
    name: "Arc Tesla",
    description: "Éclair instantané qui rebondit de proche en proche.",
    pieceKind: "weapon",
    pieceId: "teslaArc",
    rarity: "none",
    fromLevel: 0,
    toLevel: 1,
    effects: [],
  };
}

describe("Impulsion recalibrée", () => {
  it("tire en rafale centrée sur la cible, avec ~60 ms entre les tirs", () => {
    const game = createGame({ seed: 4, autoSpawn: false });
    const pulse = pulseOf(game);
    expect(WEAPONS.pulse?.fireRate).toBeCloseTo(1.3);
    expect(pulse.fireRate).toBeCloseTo(1.3);
    pulse.extraProjectiles = 2;

    spawnEnemy(game, "scrapDrone", 220, 0);

    const spawnTimes: Array<number> = [];
    const headings: Array<{ vx: number; vy: number }> = [];
    let seen = 0;

    for (let i = 0; i < 20; i += 1) {
      stepGame(game, idle(), FIXED_DT);
      while (seen < game.projectiles.length) {
        const shot = game.projectiles[seen];
        seen += 1;
        if (!shot) {
          continue;
        }
        spawnTimes.push(game.timeMs);
        headings.push({ vx: shot.vx, vy: shot.vy });
      }
      if (spawnTimes.length >= 3) {
        break;
      }
    }

    expect(spawnTimes).toHaveLength(3);
    for (const heading of headings) {
      expect(heading.vx).toBeGreaterThan(0);
      expect(Math.abs(heading.vy)).toBeLessThan(40);
    }

    const firstGap = (spawnTimes[1] ?? 0) - (spawnTimes[0] ?? 0);
    const secondGap = (spawnTimes[2] ?? 0) - (spawnTimes[1] ?? 0);
    expect(firstGap).toBeGreaterThanOrEqual(50);
    expect(firstGap).toBeLessThanOrEqual(85);
    expect(secondGap).toBeGreaterThanOrEqual(50);
    expect(secondGap).toBeLessThanOrEqual(85);
  });

  it("re-cible le prochain ennemi si la première cible est déjà morte", () => {
    const game = createGame({ seed: 5, autoSpawn: false });
    pulseOf(game).extraProjectiles = 1;

    const first = spawnEnemy(game, "scrapDrone", 160, 0);
    spawnEnemy(game, "scrapDrone", 0, 180);

    stepGame(game, idle(), FIXED_DT);
    expect(game.projectiles).toHaveLength(1);
    expect(game.projectiles[0]?.vx ?? 0).toBeGreaterThan(0);

    first.hp = 0;
    game.projectiles = [];

    let guard = 0;
    while (game.projectiles.length === 0 && guard < 12) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    const burstShot = game.projectiles[0];
    expect(burstShot).toBeDefined();
    expect(burstShot?.vy ?? 0).toBeGreaterThan(0);
    expect(Math.abs(burstShot?.vx ?? 0)).toBeLessThan(40);
  });

  it("pénètre un ennemi puis continue sans le retoucher", () => {
    const game = createGame({ seed: 12, autoSpawn: false });
    const pulse = pulseOf(game);
    pulse.pierce = 1;
    pulse.damage = 10;

    const first = spawnEnemy(game, "scrapDrone", 70, 0);
    const second = spawnEnemy(game, "scrapDrone", 108, 0);
    first.hp = 80;
    first.maxHp = 80;
    second.hp = 80;
    second.maxHp = 80;
    first.moveSpeed = 0;
    second.moveSpeed = 0;

    let guard = 0;
    while ((first.hp === 80 || second.hp === 80) && guard < 40) {
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    expect(first.hp).toBe(70);
    expect(second.hp).toBe(70);

    const firstHpAfterPierce = first.hp;
    for (let i = 0; i < 8; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(first.hp).toBe(firstHpAfterPierce);
  });

  it("pénètre deux ennemis superposés dans le même pas de simulation", () => {
    const game = createGame({ seed: 13, autoSpawn: false });
    game.weapons = [];

    const first = spawnEnemy(game, "scrapDrone", 70, 0);
    const second = spawnEnemy(game, "scrapDrone", 70, 0);
    first.hp = 80;
    first.maxHp = 80;
    second.hp = 80;
    second.maxHp = 80;
    first.moveSpeed = 0;
    second.moveSpeed = 0;

    game.projectiles.push({
      id: 501,
      x: 70,
      y: 0,
      vx: 0,
      vy: 0,
      damage: 10,
      radius: 4,
      lifeMs: 400,
      color: 0xff_c1_4a,
      pierceRemaining: 1,
      hitIds: [],
      owner: "player",
    });

    stepGame(game, idle(), FIXED_DT);
    expect(first.hp).toBe(70);
    expect(second.hp).toBe(70);
  });
});

describe("Arc Tesla", () => {
  it("frappe l'ennemi le plus proche puis rebondit sur des ennemis distincts à portée", () => {
    const game = createGame({ seed: 6, autoSpawn: false, weaponId: "teslaArc" });
    const tesla = teslaOf(game);
    const first = spawnEnemy(game, "scrapDrone", 90, 0);
    const second = spawnEnemy(game, "scrapDrone", 90 + 110, 0);
    const third = spawnEnemy(game, "scrapDrone", 90 + 110 + 110, 0);
    const far = spawnEnemy(game, "scrapDrone", 90 + 110 + 110 + tesla.bounceRange + 40, 0);

    const hp = {
      first: first.hp,
      second: second.hp,
      third: third.hp,
      far: far.hp,
    };

    stepGame(game, idle(), FIXED_DT);

    expect(first.hp).toBe(hp.first - tesla.damage);
    expect(second.hp).toBe(hp.second - tesla.damage);
    expect(third.hp).toBe(hp.third - tesla.damage);
    expect(far.hp).toBe(hp.far);
    expect(game.chains).toHaveLength(1);
    expect(game.chains[0]?.points.length).toBe(4);
  });

  it("respecte la portée initiale et n'enchaîne pas hors portée de rebond", () => {
    const game = createGame({ seed: 7, autoSpawn: false, weaponId: "teslaArc" });
    const tesla = teslaOf(game);
    const outOfRange = spawnEnemy(game, "scrapDrone", tesla.range + 30, 0);
    const hp = outOfRange.hp;

    stepGame(game, idle(), FIXED_DT);
    expect(outOfRange.hp).toBe(hp);
    expect(game.chains).toHaveLength(0);

    const near = spawnEnemy(game, "scrapDrone", 80, 0);
    const isolated = spawnEnemy(game, "scrapDrone", 80 + tesla.bounceRange + 36, 0);
    stepGame(game, idle(), FIXED_DT);

    expect(near.hp).toBe(near.maxHp - tesla.damage);
    expect(isolated.hp).toBe(isolated.maxHp);
  });

  it("lance une chaîne simultanée supplémentaire vers une autre cible distincte", () => {
    const game = createGame({ seed: 18, autoSpawn: false, weaponId: "teslaArc" });
    const tesla = teslaOf(game);
    tesla.chainCount = 2;
    tesla.bounceCount = 0;

    const left = spawnEnemy(game, "scrapDrone", -90, 0);
    const right = spawnEnemy(game, "scrapDrone", 90, 0);
    left.moveSpeed = 0;
    right.moveSpeed = 0;

    stepGame(game, idle(), FIXED_DT);

    expect(left.hp).toBe(left.maxHp - tesla.damage);
    expect(right.hp).toBe(right.maxHp - tesla.damage);
    expect(game.chains).toHaveLength(2);
    expect(game.chains.every((bolt) => bolt.points.length === 2)).toBe(true);
  });

  it("ajoute un rebond quand bounceCount augmente", () => {
    const game = createGame({ seed: 8, autoSpawn: false, weaponId: "teslaArc" });
    teslaOf(game).bounceCount = 3;

    const enemies = [
      spawnEnemy(game, "scrapDrone", 70, 0),
      spawnEnemy(game, "scrapDrone", 70 + 90, 0),
      spawnEnemy(game, "scrapDrone", 70 + 180, 0),
      spawnEnemy(game, "scrapDrone", 70 + 270, 0),
    ];

    stepGame(game, idle(), FIXED_DT);

    for (const enemy of enemies) {
      expect(enemy.hp).toBe(enemy.maxHp - teslaOf(game).damage);
    }
    expect(game.chains[0]?.points.length).toBe(5);
  });
});

describe("plafond de 2 armes", () => {
  it("démarre avec Impulsion seule, slot 1/2", () => {
    const game = createGame({ seed: 9, autoSpawn: false });
    expect(game.weapons).toHaveLength(1);
    expect(game.weapons[0]?.id).toBe("pulse");
    expect(game.maxEquippedWeapons).toBe(2);
    expect(getExoskeletonSlotCap(1)).toBe(2);
  });

  it("refuse d'équiper une 3ᵉ arme", () => {
    const game = createGame({ seed: 11, autoSpawn: false });
    expect(offerAndApply(game, teslaOffer())).toBe(true);
    expect(game.weapons).toHaveLength(2);
    expect(offerAndApply(game, teslaOffer())).toBe(false);
    expect(game.weapons).toHaveLength(2);
    expect(
      offerAndApply(game, {
        id: "equip-orbitalDrones",
        kind: "weapon",
        name: "Drones Orbitaux",
        description: "",
        pieceKind: "weapon",
        pieceId: "orbitalDrones",
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      }),
    ).toBe(false);
    expect(game.weapons).toHaveLength(2);
  });
});

describe("portée d'Impulsion", () => {
  it("atteint une cible à la portée upgradée", () => {
    const game = createGame({ seed: 21, autoSpawn: false });
    const pulse = pulseOf(game);
    pulse.range = 640;
    const enemy = spawnEnemy(game, "scrapDrone", 600, 0);
    enemy.hp = 80;
    enemy.maxHp = 80;
    enemy.moveSpeed = 0;

    let guard = 0;
    while (enemy.hp === 80 && guard < 180) {
      enemy.x = 600;
      enemy.y = 0;
      stepGame(game, idle(), FIXED_DT);
      guard += 1;
    }

    expect(enemy.hp).toBeLessThan(80);
  });
});
