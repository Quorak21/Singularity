import { describe, expect, it } from "vitest";
import { MAX_EQUIPPED_WEAPONS, UPGRADES, WEAPON_EQUIP_OFFERS, WEAPONS } from "../src/data";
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

function maxStatUpgrades(game: GameState): void {
  for (const upgrade of UPGRADES) {
    game.upgradeStacks[upgrade.id] = upgrade.maxStacks;
  }
}

function offerAndApply(game: GameState, upgradeId: string): boolean {
  const offer =
    UPGRADES.find((upgrade) => upgrade.id === upgradeId) ??
    WEAPON_EQUIP_OFFERS.find((upgrade) => upgrade.id === upgradeId);
  expect(offer).toBeDefined();
  if (!offer) {
    return false;
  }
  game.status = "levelup";
  game.pendingLevelUps = Math.max(1, game.pendingLevelUps);
  game.pendingUpgrades = [offer];
  return applyUpgrade(game, upgradeId);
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

  it("ajoute un rebond par stack de Salve", () => {
    const game = createGame({ seed: 8, autoSpawn: false, weaponId: "teslaArc" });
    teslaOf(game).extraProjectiles = 1;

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
    expect(MAX_EQUIPPED_WEAPONS).toBe(2);
  });

  it("propose Arc Tesla au level-up seulement si un slot est libre", () => {
    const open = createGame({ seed: 10, autoSpawn: false });
    maxStatUpgrades(open);
    open.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(open, idle(), FIXED_DT);

    expect(open.status).toBe("levelup");
    expect(open.pendingUpgrades).toHaveLength(1);
    expect(open.pendingUpgrades[0]?.id).toBe("equip-teslaArc");
    expect(open.pendingUpgrades[0]?.kind).toBe("weapon");

    expect(applyUpgrade(open, "equip-teslaArc")).toBe(true);
    expect(open.weapons.map((weapon) => weapon.id)).toEqual(["pulse", "teslaArc"]);

    maxStatUpgrades(open);
    open.pendingLevelUps = 1;
    open.status = "playing";
    open.gems.push({ id: 100, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(open, idle(), FIXED_DT);

    expect(open.weapons).toHaveLength(2);
    expect(open.status).toBe("playing");
    expect(open.pendingUpgrades.some((upgrade) => upgrade.kind === "weapon")).toBe(false);
  });

  it("refuse d'équiper une 3ᵉ arme et applique les upgrades aux deux slots", () => {
    const game = createGame({ seed: 11, autoSpawn: false });
    expect(offerAndApply(game, "equip-teslaArc")).toBe(true);
    expect(game.weapons).toHaveLength(2);

    expect(offerAndApply(game, "equip-teslaArc")).toBe(false);
    expect(game.weapons).toHaveLength(2);

    const pulseDamage = pulseOf(game).damage;
    const teslaDamage = teslaOf(game).damage;
    expect(offerAndApply(game, "damage-up")).toBe(true);
    expect(pulseOf(game).damage).toBeCloseTo(pulseDamage * 1.2);
    expect(teslaOf(game).damage).toBeCloseTo(teslaDamage * 1.2);

    expect(offerAndApply(game, "multishot")).toBe(true);
    expect(pulseOf(game).extraProjectiles).toBe(1);
    expect(teslaOf(game).extraProjectiles).toBe(1);
  });
});
