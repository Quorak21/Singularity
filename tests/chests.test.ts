import { describe, expect, it } from "vitest";
import {
  CAPACITOR_OBJECT_ID,
  OBJECTS,
  SCRAP_CHEST_COUNT,
  SCRAP_CHEST_MIN_SEPARATION,
  SCRAP_CHEST_PLAYER_CLEARANCE,
  WEAPON_EQUIP_OFFERS,
  formatRunObjectLine,
  getScrapChestCost,
} from "../src/data";
import { isChestInsideArena, isSafeChestPosition } from "../src/engine/chests";
import { FIXED_DT } from "../src/engine/loop";
import { refreshLiveMasteryBonuses } from "../src/engine/mastery";
import { applyUpgrade, createGame, stepGame, togglePause } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";
import { SAVE_SCHEMA_VERSION, createDefaultSave } from "../src/save/schema";
import { applyRunResult } from "../src/save/storage";
import { formatChestPrompt } from "../src/ui/format";

function idle(interact = false) {
  return { x: 0, y: 0, interact };
}

function standOnChest(game: GameState, index = 0): void {
  const chest = game.chests[index];
  if (!chest) {
    throw new Error("Missing chest");
  }
  game.player.x = chest.x;
  game.player.y = chest.y;
}

function assertSafeChests(game: GameState): void {
  expect(game.chests).toHaveLength(SCRAP_CHEST_COUNT);
  for (const chest of game.chests) {
    expect(isChestInsideArena(chest.x, chest.y)).toBe(true);
    expect(isSafeChestPosition(game, chest.x, chest.y, chest.id)).toBe(true);
    const playerDist = Math.hypot(chest.x - game.player.x, chest.y - game.player.y);
    expect(playerDist).toBeGreaterThanOrEqual(SCRAP_CHEST_PLAYER_CLEARANCE);
  }
  for (let i = 0; i < game.chests.length; i += 1) {
    for (let j = i + 1; j < game.chests.length; j += 1) {
      const a = game.chests[i];
      const b = game.chests[j];
      if (!a || !b) {
        continue;
      }
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(SCRAP_CHEST_MIN_SEPARATION);
    }
  }
}

describe("Coffres à Scraps", () => {
  it("calcule le coût roundTo5(25 * 1.45^n) pour n = 0..10", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => getScrapChestCost(n))).toEqual([
      25, 35, 55, 75, 110, 160, 230, 335, 490, 710, 1025,
    ]);
    expect(formatChestPrompt(25, true)).toBe("[E] 25");
    expect(formatChestPrompt(25, false)).toBe("25 Scraps");
  });

  it("place 3 coffres sûrs, espacés, loin du spawn", () => {
    const game = createGame({ seed: 190, autoSpawn: false });
    expect(game.chestsOpened).toBe(0);
    expect(game.runObjects).toEqual({});
    assertSafeChests(game);
  });

  it("n'ouvre pas un coffre au contact seul, ni si les Scraps sont insuffisants", () => {
    const game = createGame({ seed: 191, autoSpawn: false });
    game.weapons = [];
    standOnChest(game);
    game.scraps = 25;
    stepGame(game, idle(false), FIXED_DT);
    expect(game.chestsOpened).toBe(0);
    expect(game.scraps).toBe(25);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBeUndefined();

    game.scraps = 24;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.chestsOpened).toBe(0);
    expect(game.scraps).toBe(24);
    expect(game.chests).toHaveLength(SCRAP_CHEST_COUNT);
  });

  it("ouvre le coffre le plus proche avec E, donne le Condensateur et replace un coffre", () => {
    const game = createGame({ seed: 192, autoSpawn: false });
    const pulse = game.weapons[0];
    expect(pulse).toBeDefined();
    const baseDamage = pulse?.damage ?? 0;
    const first = game.chests[0];
    const second = game.chests[1];
    expect(first && second).toBeTruthy();
    if (!first || !second) {
      return;
    }

    game.chests = [
      { ...first, x: 40, y: 0 },
      { ...second, x: 70, y: 0 },
      ...game.chests.slice(2),
    ];
    game.player.x = 40;
    game.player.y = 0;
    game.scraps = 40;
    const openedId = game.chests[0]?.id;
    stepGame(game, idle(true), FIXED_DT);

    expect(game.scraps).toBe(15);
    expect(game.chestsOpened).toBe(1);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);
    expect(game.weapons[0]?.damage).toBe(baseDamage + 2);
    expect(game.chests.some((chest) => chest.id === openedId)).toBe(false);
    expect(game.chests).toHaveLength(SCRAP_CHEST_COUNT);
    expect(game.toasts.some((toast) => toast.text === "Condensateur (+2 dégâts)")).toBe(true);
    expect(game.fx.some((burst) => burst.kind === "pickup")).toBe(true);
    for (const chest of game.chests) {
      expect(isChestInsideArena(chest.x, chest.y)).toBe(true);
    }

    const teslaOffer = WEAPON_EQUIP_OFFERS.find((offer) => offer.pieceId === "teslaArc");
    expect(teslaOffer).toBeDefined();
    if (!teslaOffer) {
      return;
    }
    game.status = "levelup";
    game.pendingUpgrades = [teslaOffer];
    game.pendingLevelUps = 1;
    expect(applyUpgrade(game, teslaOffer.id)).toBe(true);
    const tesla = game.weapons.find((weapon) => weapon.id === "teslaArc");
    expect(tesla).toBeDefined();
    const fresh = createGame({ seed: 192, autoSpawn: false, weaponId: "teslaArc" });
    expect(tesla?.damage).toBe((fresh.weapons[0]?.damage ?? 0) + 2);

    standOnChest(game);
    game.scraps = 35;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.chestsOpened).toBe(2);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(2);
    expect(game.weapons[0]?.damage).toBe(baseDamage + 4);
    const capacitor = OBJECTS[CAPACITOR_OBJECT_ID];
    expect(capacitor).toBeDefined();
    if (capacitor) {
      expect(formatRunObjectLine(capacitor, 2)).toBe("Condensateur Nv 2 (+4 dégâts)");
    }
  });

  it("conserve le bonus plat du Condensateur après un recalcul de maîtrise", () => {
    const game = createGame({ seed: 193, autoSpawn: false });
    standOnChest(game);
    game.scraps = 25;
    stepGame(game, idle(true), FIXED_DT);
    const afterChest = game.weapons[0]?.damage ?? 0;
    refreshLiveMasteryBonuses(game, {
      ...game.weaponMastery,
      pulse: { xp: 0, level: 10, overclockXp: 0 },
    });
    expect(game.weapons[0]?.damage).toBeGreaterThan(afterChest);
    const withoutObject = createGame({
      seed: 193,
      autoSpawn: false,
      weaponMastery: {
        pulse: { xp: 0, level: 10, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
    });
    expect(game.weapons[0]?.damage).toBeCloseTo((withoutObject.weapons[0]?.damage ?? 0) + 2);
  });

  it("ignore E hors run active et gèle toasts / FX en pause et level-up", () => {
    const paused = createGame({ seed: 194, autoSpawn: false });
    paused.weapons = [];
    standOnChest(paused);
    paused.scraps = 25;
    expect(togglePause(paused)).toBe(true);
    stepGame(paused, idle(true), FIXED_DT);
    expect(paused.chestsOpened).toBe(0);
    expect(paused.scraps).toBe(25);

    const leveling = createGame({ seed: 195, autoSpawn: false });
    leveling.weapons = [];
    standOnChest(leveling);
    leveling.scraps = 25;
    leveling.status = "levelup";
    leveling.toasts.push({
      id: 1,
      x: 0,
      y: 0,
      text: "Condensateur (+2 dégâts)",
      lifeMs: 800,
      maxLifeMs: 1100,
    });
    stepGame(leveling, idle(true), FIXED_DT);
    expect(leveling.chestsOpened).toBe(0);
    expect(leveling.toasts[0]?.lifeMs).toBe(800);

    const over = createGame({ seed: 196, autoSpawn: false });
    over.weapons = [];
    standOnChest(over);
    over.scraps = 25;
    over.status = "gameover";
    stepGame(over, idle(true), FIXED_DT);
    expect(over.chestsOpened).toBe(0);

    const victory = createGame({ seed: 197, autoSpawn: false });
    victory.weapons = [];
    standOnChest(victory);
    victory.scraps = 25;
    victory.status = "victory";
    stepGame(victory, idle(true), FIXED_DT);
    expect(victory.chestsOpened).toBe(0);
  });

  it("remet coffres ouverts et objets à 0 en nouvelle run, hors SaveDataV1", () => {
    const game = createGame({ seed: 198, autoSpawn: false });
    standOnChest(game);
    game.scraps = 25;
    stepGame(game, idle(true), FIXED_DT);
    expect(game.chestsOpened).toBe(1);
    expect(game.runObjects[CAPACITOR_OBJECT_ID]).toBe(1);

    const replay = createGame({ seed: 199, autoSpawn: false });
    expect(replay.chestsOpened).toBe(0);
    expect(replay.runObjects).toEqual({});
    expect(replay.scraps).toBe(0);
    expect(replay.chests).toHaveLength(SCRAP_CHEST_COUNT);

    const save = applyRunResult(createDefaultSave(), { kills: game.kills, timeMs: 8000 });
    expect(save.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect("chestsOpened" in save).toBe(false);
    expect("runObjects" in save).toBe(false);
    expect(JSON.stringify(save)).not.toContain("chestsOpened");
    expect(JSON.stringify(save)).not.toContain("capacitor");
  });
});
