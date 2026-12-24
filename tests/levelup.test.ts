import { describe, expect, it } from "vitest";
import { RARITIES, RARITY_ORDER, WEAPON_UPGRADE_POOLS } from "../src/data";
import type { LevelUpChoice } from "../src/data/types";
import { FIXED_DT } from "../src/engine/loop";
import { applyUpgrade, createGame, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function openLevelUp(game: GameState): void {
  game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
  stepGame(game, idle(), FIXED_DT);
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

function signatureOf(choice: LevelUpChoice): string {
  const effects = [...choice.effects]
    .map((effect) => `${effect.stat}:${effect.amount}:${effect.mode}`)
    .sort()
    .join(",");
  return `${choice.kind}|${choice.pieceId}|${effects}`;
}

function assertNoTriple(choices: Array<LevelUpChoice>): void {
  const counts = new Map<string, number>();
  for (const choice of choices) {
    const key = signatureOf(choice);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  expect([...counts.values()].every((count) => count <= 2)).toBe(true);
}

describe("raretés d'upgrade", () => {
  it("nomme les 5 raretés et fixe 1/1/2/2/3 stats distinctes", () => {
    expect(RARITY_ORDER.map((id) => RARITIES[id].name)).toEqual([
      "Ordinaire",
      "Commun",
      "Rare",
      "Épique",
      "Légendaire",
    ]);
    expect(RARITY_ORDER.map((id) => RARITIES[id].colorName)).toEqual([
      "Blanc",
      "Vert",
      "Bleu",
      "Violet",
      "Jaune",
    ]);
    expect(RARITY_ORDER.map((id) => RARITIES[id].bonusCount)).toEqual([1, 1, 2, 2, 3]);
  });

  it("tire le bon nombre de stats dans le pool de la rareté", () => {
    const game = createGame({ seed: 21, autoSpawn: false });
    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [
      {
        id: "equip-teslaArc",
        kind: "weapon",
        name: "Arc Tesla",
        description: "",
        pieceKind: "weapon",
        pieceId: "teslaArc",
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      },
    ];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    for (let seed = 1; seed <= 40; seed += 1) {
      const rolled = createGame({ seed, autoSpawn: false });
      rolled.weapons = game.weapons.map((weapon) => ({ ...weapon }));
      rolled.pendingLevelUps = 1;
      rolled.gems.push({ id: 50, x: 0, y: 0, value: 10, radius: 6 });
      stepGame(rolled, idle(), FIXED_DT);

      for (const choice of rolled.pendingUpgrades) {
        if (choice.kind !== "weapon-upgrade" || choice.rarity === "none") {
          continue;
        }
        const rarityId = choice.rarity;
        const pool = WEAPON_UPGRADE_POOLS[choice.pieceId]?.byRarity[rarityId] ?? [];
        expect(choice.effects).toHaveLength(RARITIES[rarityId].bonusCount);
        const stats = choice.effects.map((effect) => effect.stat);
        expect(new Set(stats).size).toBe(stats.length);
        for (const effect of choice.effects) {
          expect(pool.some((option) => option.stat === effect.stat && option.amount === effect.amount)).toBe(
            true,
          );
        }
      }
    }
  });
});

describe("tirage de level-up", () => {
  it("ne propose aucun upgrade générique et garantit au moins 1 nouvelle arme si un slot est libre", () => {
    for (let seed = 1; seed <= 48; seed += 1) {
      const game = createGame({ seed, autoSpawn: false });
      openLevelUp(game);

      expect(game.status).toBe("levelup");
      expect(game.pendingUpgrades).toHaveLength(3);
      expect(
        game.pendingUpgrades.some(
          (choice) =>
            choice.kind === "weapon" && (choice.pieceId === "teslaArc" || choice.pieceId === "orbitalDrones"),
        ),
      ).toBe(true);
      expect(
        game.pendingUpgrades.every(
          (choice) =>
            (choice.kind === "weapon" &&
              (choice.pieceId === "teslaArc" || choice.pieceId === "orbitalDrones")) ||
            (choice.kind === "weapon-upgrade" && choice.pieceId === "pulse"),
        ),
      ).toBe(true);
      expect(game.pendingUpgrades.some((choice) => choice.id === "damage-up" || choice.id === "move-speed")).toBe(
        false,
      );
    }
  });

  it("peut proposer 2 nouvelles armes distinctes sans jamais doubler la même nouvelle arme", () => {
    let sawTwoNewWeapons = false;
    const guaranteedSlots = new Set<number>();

    for (let seed = 1; seed <= 240; seed += 1) {
      const game = createGame({ seed, autoSpawn: false });
      openLevelUp(game);

      const newWeapons = game.pendingUpgrades.filter((choice) => choice.kind === "weapon");
      expect(newWeapons.length).toBeGreaterThanOrEqual(1);
      const ids = newWeapons.map((choice) => choice.pieceId);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => id === "teslaArc" || id === "orbitalDrones")).toBe(true);

      if (newWeapons.length === 2) {
        sawTwoNewWeapons = true;
        expect(ids).toContain("teslaArc");
        expect(ids).toContain("orbitalDrones");
      }

      const firstNewIndex = game.pendingUpgrades.findIndex((choice) => choice.kind === "weapon");
      expect(firstNewIndex).toBeGreaterThanOrEqual(0);
      guaranteedSlots.add(firstNewIndex);
    }

    expect(sawTwoNewWeapons).toBe(true);
    expect(guaranteedSlots.size).toBeGreaterThan(1);
  });

  it("respecte le plafond de 2 armes et n'offre plus de nouvelle arme ensuite", () => {
    const game = createGame({ seed: 10, autoSpawn: false });
    openLevelUp(game);
    const tesla = game.pendingUpgrades.find((choice) => choice.kind === "weapon");
    expect(tesla).toBeDefined();
    if (!tesla) {
      return;
    }
    expect(applyUpgrade(game, tesla.id)).toBe(true);
    expect(game.weapons).toHaveLength(2);
    expect(game.weapons[0]?.id).toBe("pulse");
    expect(["teslaArc", "orbitalDrones"]).toContain(game.weapons[1]?.id);

    game.pendingLevelUps = 1;
    game.status = "playing";
    openLevelUp(game);

    expect(game.weapons).toHaveLength(2);
    expect(game.pendingUpgrades).toHaveLength(3);
    expect(game.pendingUpgrades.every((choice) => choice.kind === "weapon-upgrade")).toBe(true);
    expect(game.pendingUpgrades.some((choice) => choice.kind === "weapon")).toBe(false);
    expect(
      game.pendingUpgrades.every((choice) => game.weapons.some((weapon) => weapon.id === choice.pieceId)),
    ).toBe(true);
  });

  it("n'offre jamais 3 cartes identiques dans un même tirage", () => {
    for (let seed = 1; seed <= 240; seed += 1) {
      const solo = createGame({ seed, autoSpawn: false });
      openLevelUp(solo);
      expect(solo.pendingUpgrades).toHaveLength(3);
      expect(solo.pendingUpgrades.some((choice) => choice.kind === "weapon")).toBe(true);
      assertNoTriple(solo.pendingUpgrades);

      const duo = createGame({ seed: seed + 1000, autoSpawn: false });
      duo.status = "levelup";
      duo.pendingLevelUps = 1;
      duo.pendingUpgrades = [
        {
          id: "equip-teslaArc",
          kind: "weapon",
          name: "Arc Tesla",
          description: "",
          pieceKind: "weapon",
          pieceId: "teslaArc",
          rarity: "none",
          fromLevel: 0,
          toLevel: 1,
          effects: [],
        },
      ];
      expect(applyUpgrade(duo, "equip-teslaArc")).toBe(true);
      duo.pendingLevelUps = 1;
      duo.status = "playing";
      openLevelUp(duo);
      expect(duo.pendingUpgrades).toHaveLength(3);
      assertNoTriple(duo.pendingUpgrades);
    }

    const forced = createGame({ seed: 77, autoSpawn: false });
    forced.status = "levelup";
    forced.pendingLevelUps = 1;
    forced.pendingUpgrades = [
      {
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
      },
    ];
    expect(applyUpgrade(forced, "equip-orbitalDrones")).toBe(true);
    forced.rng.next = () => 0;
    forced.pendingLevelUps = 1;
    forced.status = "playing";
    openLevelUp(forced);
    expect(forced.pendingUpgrades).toHaveLength(3);
    assertNoTriple(forced.pendingUpgrades);
    const firstForced = forced.pendingUpgrades[0];
    expect(firstForced).toBeDefined();
    if (firstForced) {
      expect(forced.pendingUpgrades.filter((choice) => signatureOf(choice) === signatureOf(firstForced)).length).toBeLessThanOrEqual(
        2,
      );
    }
  });
});

describe("upgrades d'arme ciblés", () => {
  it("applique un upgrade d'Impulsion sans modifier Arc Tesla", () => {
    const game = createGame({ seed: 14, autoSpawn: false });
    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [
      {
        id: "equip-teslaArc",
        kind: "weapon",
        name: "Arc Tesla",
        description: "",
        pieceKind: "weapon",
        pieceId: "teslaArc",
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      },
    ];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    const pulseBefore = { ...pulseOf(game) };
    const teslaBefore = { ...teslaOf(game) };
    const choice: LevelUpChoice = {
      id: "upgrade-pulse-test",
      kind: "weapon-upgrade",
      name: "Impulsion",
      description: "+6 dégâts · +60 vitesse projectile",
      pieceKind: "weapon",
      pieceId: "pulse",
      rarity: "rare",
      fromLevel: 1,
      toLevel: 2,
      effects: [
        { stat: "damage", amount: 6, mode: "flat" },
        { stat: "projectileSpeed", amount: 60, mode: "flat" },
      ],
    };

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [choice];
    expect(applyUpgrade(game, choice.id)).toBe(true);

    expect(pulseOf(game).damage).toBe(pulseBefore.damage + 6);
    expect(pulseOf(game).projectileSpeed).toBe(pulseBefore.projectileSpeed + 60);
    expect(pulseOf(game).level).toBe(2);
    expect(teslaOf(game).damage).toBe(teslaBefore.damage);
    expect(teslaOf(game).pierce).toBe(teslaBefore.pierce);
    expect(teslaOf(game).level).toBe(1);
  });

  it("applique un upgrade d'Arc Tesla sans modifier Impulsion", () => {
    const game = createGame({ seed: 15, autoSpawn: false });
    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [
      {
        id: "equip-teslaArc",
        kind: "weapon",
        name: "Arc Tesla",
        description: "",
        pieceKind: "weapon",
        pieceId: "teslaArc",
        rarity: "none",
        fromLevel: 0,
        toLevel: 1,
        effects: [],
      },
    ];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    const pulseBefore = { ...pulseOf(game) };
    const teslaBefore = { ...teslaOf(game) };
    const choice: LevelUpChoice = {
      id: "upgrade-tesla-test",
      kind: "weapon-upgrade",
      name: "Arc Tesla",
      description: "+1 rebond · +45 portée de rebond",
      pieceKind: "weapon",
      pieceId: "teslaArc",
      rarity: "epic",
      fromLevel: 1,
      toLevel: 2,
      effects: [
        { stat: "bounceCount", amount: 1, mode: "flat" },
        { stat: "bounceRange", amount: 45, mode: "flat" },
      ],
    };

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [choice];
    expect(applyUpgrade(game, choice.id)).toBe(true);

    expect(teslaOf(game).bounceCount).toBe(teslaBefore.bounceCount + 1);
    expect(teslaOf(game).bounceRange).toBe(teslaBefore.bounceRange + 45);
    expect(teslaOf(game).level).toBe(2);
    expect(pulseOf(game).damage).toBe(pulseBefore.damage);
    expect(pulseOf(game).bounceCount).toBe(pulseBefore.bounceCount);
    expect(pulseOf(game).level).toBe(1);
  });
});
