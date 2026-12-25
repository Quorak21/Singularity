import { describe, expect, it } from "vitest";
import {
  CHASSIS,
  ENEMIES,
  NANOREPAIR_HEAL,
  NANOREPAIR_RADIUS,
  chassisMasteryHpBonus,
  computeSharedBonuses,
  getExoskeletonSlotCap,
  masteryXpForEnemy,
  masteryXpRequiredForLevel,
} from "../src/data";
import type { LevelUpChoice } from "../src/data/types";
import { applyChassisMasteryXp } from "../src/engine/mastery";
import { FIXED_DT } from "../src/engine/loop";
import { applyJammerZoneDamage, dropJammerZone } from "../src/engine/jammer";
import { applyUpgrade, createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0, dash: false };
}

function chassisAt(prototypeLevel: number, voltLevel: number, bastionLevel = 1) {
  return {
    prototype: { xp: 0, level: prototypeLevel },
    volt: { xp: 0, level: voltLevel },
    bastion: { xp: 0, level: bastionLevel },
  };
}

function defaultWeapons() {
  return {
    pulse: { xp: 0, level: 1, overclockXp: 0 },
    teslaArc: { xp: 0, level: 1, overclockXp: 0 },
    orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
  };
}

function hitByContact(game: GameState): number {
  const before = game.player.hp;
  spawnEnemy(game, "scrapDrone", 0, 0);
  stepGame(game, idle(), FIXED_DT);
  return before - game.player.hp;
}

describe("XP de maîtrise d'exo-squelette", () => {
  it("suit la même courbe que les armes et plafonne au niveau 100", () => {
    expect(masteryXpRequiredForLevel(1)).toBe(80);
    const first = applyChassisMasteryXp({ xp: 0, level: 1 }, 80);
    expect(first.progress).toEqual({ xp: 0, level: 2 });

    const almost = applyChassisMasteryXp(
      { xp: masteryXpRequiredForLevel(99) - 5, level: 99 },
      40,
    );
    expect(almost.progress).toEqual({ xp: 0, level: 100 });

    const capped = applyChassisMasteryXp({ xp: 0, level: 100 }, 500);
    expect(capped.progress).toEqual({ xp: 0, level: 100 });
    expect(capped.levelsGained).toBe(0);
  });

  it("donne +50 % PV pile au niveau 100", () => {
    expect(chassisMasteryHpBonus(1)).toBe(0);
    expect(chassisMasteryHpBonus(15)).toBeCloseTo(0.07);
    expect(chassisMasteryHpBonus(99)).toBeCloseTo(0.49);
    expect(chassisMasteryHpBonus(100)).toBe(0.5);

    const game = createGame({
      seed: 301,
      autoSpawn: false,
      chassisMastery: chassisAt(100, 1),
    });
    expect(game.player.maxHp).toBeCloseTo(100 * 1.5 + 25);
    expect(game.player.hp).toBeCloseTo(game.player.maxHp);
  });

  it("attribue l'XP de kill à l'exo-squelette actif", () => {
    const game = createGame({ seed: 302, autoSpawn: false, chassisId: "volt" });
    const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.chassisMastery.volt?.xp).toBe(masteryXpForEnemy("scrapDrone"));
    expect(game.chassisMastery.prototype?.xp).toBe(0);
    expect(game.chassisMasteryXpGained).toBe(8);
  });
});

describe("Volt et stats de départ", () => {
  it("équipe Arc Tesla et applique 85 PV, vitesse 235 et dash 2500 ms", () => {
    const volt = CHASSIS.volt;
    expect(volt).toBeDefined();
    const game = createGame({ seed: 303, autoSpawn: false, chassisId: "volt" });
    expect(game.chassisId).toBe("volt");
    expect(game.weapons[0]?.id).toBe("teslaArc");
    expect(game.player.maxHp).toBe(85);
    expect(game.player.hp).toBe(85);
    expect(game.player.moveSpeed).toBe(235);
    expect(game.player.dashCooldownMaxMs).toBe(2500);
  });

  it("démarre Prototype avec Impulsion, 100 PV, vitesse 210 et dash 3000 ms", () => {
    const game = createGame({ seed: 304, autoSpawn: false });
    expect(game.weapons[0]?.id).toBe("pulse");
    expect(game.player.maxHp).toBe(100);
    expect(game.player.moveSpeed).toBe(210);
    expect(game.player.dashCooldownMaxMs).toBe(3000);
  });
});

describe("Bastion et stats de départ", () => {
  it("équipe Drones Orbitaux et applique 135 PV, vitesse 190 et dash 3400 ms", () => {
    const bastion = CHASSIS.bastion;
    expect(bastion).toBeDefined();
    expect(bastion?.maxHp).toBe(135);
    expect(bastion?.moveSpeed).toBe(190);
    expect(bastion?.dashCooldownMs).toBe(3400);
    expect(bastion?.startingWeaponId).toBe("orbitalDrones");

    const game = createGame({ seed: 311, autoSpawn: false, chassisId: "bastion" });
    expect(game.chassisId).toBe("bastion");
    expect(game.weapons[0]?.id).toBe("orbitalDrones");
    expect(game.player.maxHp).toBe(135);
    expect(game.player.hp).toBe(135);
    expect(game.player.moveSpeed).toBe(190);
    expect(game.player.dashCooldownMaxMs).toBe(3400);
  });

  it("attribue l'XP de kill à Bastion sans toucher les autres exo-squelettes", () => {
    const game = createGame({ seed: 312, autoSpawn: false, chassisId: "bastion" });
    const enemy = spawnEnemy(game, "scrapDrone", 220, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.chassisMastery.bastion?.xp).toBe(masteryXpForEnemy("scrapDrone"));
    expect(game.chassisMastery.prototype?.xp).toBe(0);
    expect(game.chassisMastery.volt?.xp).toBe(0);
  });
});

describe("bonus partagés d'exo-squelette", () => {
  it("calcule PV, dash, réduction et vitesse aux paliers Prototype et Volt", () => {
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(10, 10))).toMatchObject({
      maxHp: 5,
      dashCooldownReduction: 0,
      damageReduction: 0.03,
      moveSpeed: 0,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(20, 20))).toMatchObject({
      maxHp: 5,
      dashCooldownReduction: 0.02,
      damageReduction: 0.03,
      moveSpeed: 0.02,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(100, 100))).toMatchObject({
      maxHp: 25,
      dashCooldownReduction: 0.1,
      damageReduction: 0.15,
      moveSpeed: 0.1,
    });
  });

  it("applique PV max et réduction de dash de Prototype au lancement", () => {
    const game = createGame({
      seed: 305,
      autoSpawn: false,
      chassisMastery: chassisAt(100, 1),
    });
    expect(game.player.maxHp).toBeCloseTo(175);
    expect(game.player.dashCooldownMaxMs).toBeCloseTo(2700);
  });

  it("cumule la vitesse de Volt avec les Drones Orbitaux", () => {
    const game = createGame({
      seed: 306,
      autoSpawn: false,
      chassisId: "volt",
      chassisMastery: chassisAt(1, 100),
      weaponMastery: {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 100, overclockXp: 0 },
      },
    });
    expect(game.sharedBonuses.moveSpeed).toBeCloseTo(0.2);
    expect(game.player.moveSpeed).toBeCloseTo(235 * 1.2);
  });

  it("réduit les dégâts de contact, projectile, laser et zone", () => {
    const chassisMastery = chassisAt(1, 100);
    const contact = createGame({
      seed: 307,
      autoSpawn: false,
      chassisMastery,
    });
    contact.weapons = [];
    const contactLost = hitByContact(contact);
    expect(contactLost).toBeCloseTo(10 * 0.85);

    const shot = createGame({
      seed: 308,
      autoSpawn: false,
      chassisMastery,
    });
    shot.weapons = [];
    const shooter = ENEMIES.shooter;
    expect(shooter?.ranged).toBeDefined();
    shot.projectiles.push({
      id: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      damage: shooter?.ranged?.projectileDamage ?? 8,
      radius: 8,
      lifeMs: 400,
      color: 0xff_00_ff,
      pierceRemaining: 0,
      hitIds: [],
      owner: "enemy",
    });
    const shotBefore = shot.player.hp;
    stepGame(shot, idle(), FIXED_DT);
    expect(shotBefore - shot.player.hp).toBeCloseTo((shooter?.ranged?.projectileDamage ?? 8) * 0.85);

    const laser = createGame({
      seed: 309,
      autoSpawn: false,
      chassisMastery,
    });
    laser.weapons = [];
    const laserDef = ENEMIES.sniper?.laser;
    expect(laserDef).toBeDefined();
    spawnEnemy(laser, "sniper", laserDef?.preferredRange ?? 370, 0);
    const laserBefore = laser.player.hp;
    const beamDamage = laserDef?.beamDamage ?? 20;
    let guard = 0;
    while (laser.player.hp === laserBefore && guard < 180) {
      stepGame(laser, idle(), FIXED_DT);
      guard += 1;
    }
    expect(laserBefore - laser.player.hp).toBeCloseTo(beamDamage * 0.85);

    const zone = createGame({
      seed: 310,
      autoSpawn: false,
      chassisMastery,
    });
    const zoneDef = ENEMIES.jammer?.zone;
    expect(zoneDef).toBeDefined();
    if (!zoneDef) {
      return;
    }
    const dropped = dropJammerZone(zone, 0, 0, zoneDef);
    dropped.phase = "active";
    dropped.remainingMs = zoneDef.durationMs;
    zone.jammerTickMs = zoneDef.tickIntervalMs;
    const zoneBefore = zone.player.hp;
    expect(applyJammerZoneDamage(zone, FIXED_DT)).toBe(true);
    expect(zoneBefore - zone.player.hp).toBeCloseTo(zoneDef.tickDamage * 0.85);
  });
});

describe("bonus partagés de Bastion", () => {
  it("calcule la régénération et le soin de Nanoréparation aux paliers 10 à 100", () => {
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(1, 1, 9))).toMatchObject({
      hpRegenPerSec: 0,
      nanorepairHeal: 0,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(1, 1, 10))).toMatchObject({
      hpRegenPerSec: 0.2,
      nanorepairHeal: 0,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(1, 1, 20))).toMatchObject({
      hpRegenPerSec: 0.2,
      nanorepairHeal: 3,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(1, 1, 30))).toMatchObject({
      hpRegenPerSec: 0.4,
      nanorepairHeal: 3,
    });
    expect(computeSharedBonuses(defaultWeapons(), chassisAt(1, 1, 100))).toMatchObject({
      hpRegenPerSec: 1,
      nanorepairHeal: 15,
    });
  });

  it("régénère les PV pendant playing, plafonne à maxHp et ignore un joueur mort", () => {
    const game = createGame({
      seed: 313,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: chassisAt(1, 1, 10),
    });
    game.weapons = [];
    game.player.hp = 50;
    for (let i = 0; i < 60; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }
    expect(game.player.hp).toBeCloseTo(50.2);

    game.player.hp = game.player.maxHp - 0.001;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(game.player.maxHp);

    game.player.hp = 0;
    game.status = "playing";
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(0);
  });

  it("gèle la régénération pendant paused, levelup, gameover et victory", () => {
    const game = createGame({
      seed: 314,
      autoSpawn: false,
      chassisId: "bastion",
      chassisMastery: chassisAt(1, 1, 100),
    });
    game.weapons = [];
    game.player.hp = 40;

    game.status = "paused";
    stepGame(game, idle(), 1);
    expect(game.player.hp).toBe(40);

    game.status = "levelup";
    stepGame(game, idle(), 1);
    expect(game.player.hp).toBe(40);

    game.status = "gameover";
    stepGame(game, idle(), 1);
    expect(game.player.hp).toBe(40);

    game.status = "victory";
    stepGame(game, idle(), 1);
    expect(game.player.hp).toBe(40);
  });

  it("applique le bonus de Nanoréparation et plafonne à maxHp", () => {
    const game = createGame({
      seed: 315,
      autoSpawn: false,
      chassisId: "prototype",
      chassisMastery: chassisAt(1, 1, 100),
    });
    game.weapons = [];
    game.player.hp = 40;
    game.nanorepairs.push({
      id: 80,
      x: 0,
      y: 0,
      heal: NANOREPAIR_HEAL,
      radius: NANOREPAIR_RADIUS,
    });
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBeCloseTo(40 + NANOREPAIR_HEAL + 15 + FIXED_DT);

    game.player.hp = game.player.maxHp - 4;
    game.nanorepairs.push({
      id: 81,
      x: 0,
      y: 0,
      heal: NANOREPAIR_HEAL,
      radius: NANOREPAIR_RADIUS,
    });
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(game.player.maxHp);
  });
});

function weaponOffer(weaponId: string): LevelUpChoice {
  return {
    id: `equip-${weaponId}`,
    kind: "weapon",
    name: weaponId,
    description: "",
    pieceKind: "weapon",
    pieceId: weaponId,
    rarity: "none",
    fromLevel: 0,
    toLevel: 1,
    effects: [],
  };
}

function offerAndApply(game: ReturnType<typeof createGame>, choice: LevelUpChoice): boolean {
  game.status = "levelup";
  game.pendingLevelUps = Math.max(1, game.pendingLevelUps);
  game.pendingUpgrades = [choice];
  return applyUpgrade(game, choice.id);
}

describe("plafond de slots d'exo-squelette", () => {
  it("suit 2 + floor(niveau / 25) de 1 à 100", () => {
    expect(getExoskeletonSlotCap(1)).toBe(2);
    expect(getExoskeletonSlotCap(24)).toBe(2);
    expect(getExoskeletonSlotCap(25)).toBe(3);
    expect(getExoskeletonSlotCap(49)).toBe(3);
    expect(getExoskeletonSlotCap(50)).toBe(4);
    expect(getExoskeletonSlotCap(74)).toBe(4);
    expect(getExoskeletonSlotCap(75)).toBe(5);
    expect(getExoskeletonSlotCap(99)).toBe(5);
    expect(getExoskeletonSlotCap(100)).toBe(6);
  });

  it("fige le plafond au niveau persistant de l'exo-squelette au début de run", () => {
    const low = createGame({
      seed: 321,
      autoSpawn: false,
      chassisMastery: chassisAt(24, 1, 1),
    });
    const high = createGame({
      seed: 322,
      autoSpawn: false,
      chassisId: "volt",
      chassisMastery: chassisAt(1, 25, 1),
    });
    expect(low.maxEquippedWeapons).toBe(2);
    expect(high.maxEquippedWeapons).toBe(3);
  });

  it("permet d'équiper les 3 armes avec un exo-squelette de niveau 25 ou plus", () => {
    const game = createGame({
      seed: 323,
      autoSpawn: false,
      chassisMastery: chassisAt(25, 1, 1),
    });
    expect(game.maxEquippedWeapons).toBe(3);
    expect(offerAndApply(game, weaponOffer("teslaArc"))).toBe(true);
    expect(offerAndApply(game, weaponOffer("orbitalDrones"))).toBe(true);
    expect(game.weapons.map((weapon) => weapon.id)).toEqual(["pulse", "teslaArc", "orbitalDrones"]);
    expect(offerAndApply(game, weaponOffer("teslaArc"))).toBe(false);
    expect(game.weapons).toHaveLength(3);
  });

  it("ne propose plus de nouvelle arme une fois les 3 armes équipées", () => {
    const game = createGame({
      seed: 324,
      autoSpawn: false,
      chassisMastery: chassisAt(25, 1, 1),
    });
    expect(offerAndApply(game, weaponOffer("teslaArc"))).toBe(true);
    expect(offerAndApply(game, weaponOffer("orbitalDrones"))).toBe(true);
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("levelup");
    expect(game.pendingUpgrades.every((choice) => choice.kind === "weapon-upgrade")).toBe(true);
  });
});
