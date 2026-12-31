import { describe, expect, it } from "vitest";
import { WEAPONS, masteryXpRequiredForLevel } from "../../src/data";
import type { LevelUpChoice } from "../../src/data/types";
import { FIXED_DT } from "../../src/engine/loop";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../../src/engine/simulation";
import type { GameState } from "../../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function teslaOffer(): LevelUpChoice {
  return {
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
  };
}

function killOneHunter(game: GameState): void {
  const enemy = spawnEnemy(game, "scrapDrone", 400, 0);
  enemy.hp = 0;
  stepGame(game, idle(), FIXED_DT);
}

describe("maîtrise figée en début de run", () => {
  it("fige les bonus de maîtrise au début de run, y compris pour une arme équipée plus tard", () => {
    const startMastery = {
      pulse: { xp: masteryXpRequiredForLevel(9) - 8, level: 9, overclockXp: 0 },
      teslaArc: { xp: 0, level: 1, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
    };
    const game = createGame({
      seed: 2001,
      autoSpawn: false,
      weaponMastery: startMastery,
    });
    const pulseDamage = game.weapons[0]?.damage ?? 0;
    killOneHunter(game);
    expect(game.weaponMastery.pulse?.level).toBe(10);
    expect(game.weapons[0]?.damage).toBe(pulseDamage);
    expect(game.sharedBonuses.weaponDamage).toBe(0);

    game.status = "levelup";
    game.pendingLevelUps = 1;
    game.pendingUpgrades = [teslaOffer()];
    expect(applyUpgrade(game, "equip-teslaArc")).toBe(true);

    const tesla = game.weapons.find((weapon) => weapon.id === "teslaArc");
    const fresh = createGame({
      seed: 2001,
      autoSpawn: false,
      weaponId: "teslaArc",
      weaponMastery: {
        pulse: { xp: 0, level: 9, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    expect(tesla?.damage).toBeCloseTo(fresh.weapons[0]?.damage ?? 0);
    expect(WEAPONS.teslaArc?.damage).toBe(11);
  });

  it("n'active pas la régénération de Bastion avant la run suivante", () => {
    const game = createGame({
      seed: 2002,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: masteryXpRequiredForLevel(9) - 8, level: 9 },
      },
    });
    game.weapons = [];
    game.player.hp = 50;
    killOneHunter(game);
    expect(game.chassisMastery.bastion?.level).toBe(10);
    expect(game.sharedBonuses.hpRegenPerSec).toBe(0);

    const hp = game.player.hp;
    for (let i = 0; i < 60; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.player.hp).toBeCloseTo(hp);
  });

  it("garde le soin de Nanoréparation figé sur les bonus de début de run", () => {
    const game = createGame({
      seed: 2003,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: masteryXpRequiredForLevel(19) - 8, level: 19 },
      },
    });
    game.weapons = [];
    game.player.hp = 40;
    killOneHunter(game);
    expect(game.chassisMastery.bastion?.level).toBe(20);
    expect(game.sharedBonuses.nanorepairHeal).toBe(0);

    game.player.hp = 40;
    game.nanorepairs.push({
      id: 90,
      x: game.player.x,
      y: game.player.y,
      radius: 8,
      lifeMs: 1000,
    });
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBeGreaterThanOrEqual(55);
    expect(game.player.hp).toBeLessThan(56);
  });
});
