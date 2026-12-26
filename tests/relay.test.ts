import { describe, expect, it } from "vitest";
import { BIG_BOSS_ENEMY_ID, ENEMIES, MINI_BOSS_ENEMY_ID, WEAPONS } from "../src/data";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnBigBoss, spawnEnemy, spawnMiniBoss, stepGame } from "../src/engine/simulation";
import { isSupportBuffed, refreshSupportAuras } from "../src/engine/support";
import type { GameState } from "../src/engine/types";

function idle() {
  return { x: 0, y: 0 };
}

function relayDef() {
  const def = ENEMIES.relay;
  expect(def).toBeDefined();
  if (!def?.support) {
    throw new Error("Définition Relais manquante");
  }
  return def;
}

function liveEnemy(game: GameState, id: number) {
  return game.enemies.find((enemy) => enemy.id === id && enemy.hp > 0);
}

function pin(enemy: { x: number; y: number }, x: number, y: number): void {
  enemy.x = x;
  enemy.y = y;
}

function survive(game: GameState): void {
  game.player.hp = 10_000;
  game.player.maxHp = 10_000;
}

function isolateHunterFromRelayTargeting(game: GameState, hunter: { x: number; y: number }): void {
  const weapon = game.weapons[0];
  if (!weapon) {
    return;
  }
  weapon.range = Math.hypot(hunter.x - game.player.x, hunter.y - game.player.y) + 8;
}

function waitForHpDrop(
  game: GameState,
  enemyId: number,
  startHp: number,
  maxSteps: number,
  pinAllies: () => void,
): number {
  for (let i = 0; i < maxSteps; i += 1) {
    survive(game);
    pinAllies();
    stepGame(game, idle(), FIXED_DT);
    pinAllies();
    refreshSupportAuras(game);
    const enemy = liveEnemy(game, enemyId);
    if (enemy && enemy.hp < startHp) {
      return startHp - enemy.hp;
    }
  }
  throw new Error("Aucun dégât infligé pendant la fenêtre de test");
}

describe("Relais / Support", () => {
  it("reste immobile à son point de spawn et ne tire pas", () => {
    const game = createGame({ seed: 101, autoSpawn: false });
    game.weapons = [];
    const def = relayDef();
    expect(def.moveSpeed).toBe(0);
    const relay = spawnEnemy(game, "relay", 400, 40);
    const startX = relay.x;
    const startY = relay.y;

    for (let i = 0; i < 180; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const held = liveEnemy(game, relay.id);
    expect(held).toBeDefined();
    if (!held) {
      return;
    }
    expect(held.x).toBeCloseTo(startX, 5);
    expect(held.y).toBeCloseTo(startY, 5);
    expect(game.projectiles.filter((shot) => shot.owner === "enemy")).toHaveLength(0);
    expect(game.lasers).toHaveLength(0);
  });

  it("ne se fait ni séparer au contact ni repousser par les Drones Orbitaux", () => {
    const contactGame = createGame({ seed: 114, autoSpawn: false });
    contactGame.weapons = [];
    const contactRelay = spawnEnemy(contactGame, "relay", 80, 0);
    const hunter = spawnEnemy(contactGame, "scrapDrone", 82, 0);
    const relayX = contactRelay.x;
    const relayY = contactRelay.y;

    for (let i = 0; i < 20; i += 1) {
      stepGame(contactGame, idle(), FIXED_DT);
    }

    const heldContact = liveEnemy(contactGame, contactRelay.id);
    expect(heldContact).toBeDefined();
    if (!heldContact) {
      return;
    }
    expect(heldContact.x).toBeCloseTo(relayX, 5);
    expect(heldContact.y).toBeCloseTo(relayY, 5);
    const pushedHunter = liveEnemy(contactGame, hunter.id);
    expect(pushedHunter).toBeDefined();
    if (!pushedHunter) {
      return;
    }
    expect(Math.hypot(pushedHunter.x - heldContact.x, pushedHunter.y - heldContact.y)).toBeGreaterThan(4);

    const droneGame = createGame({ seed: 115, autoSpawn: false, weaponId: "orbitalDrones" });
    const droneRelay = spawnEnemy(droneGame, "relay", 70, 0);
    droneRelay.hp = 200;
    droneRelay.maxHp = 200;
    const droneX = droneRelay.x;
    const droneY = droneRelay.y;
    let hit = false;
    for (let i = 0; i < 90; i += 1) {
      stepGame(droneGame, idle(), FIXED_DT);
      const live = liveEnemy(droneGame, droneRelay.id);
      expect(live).toBeDefined();
      if (!live) {
        return;
      }
      expect(live.x).toBeCloseTo(droneX, 5);
      expect(live.y).toBeCloseTo(droneY, 5);
      if (live.hp < 200) {
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it("réduit de 25 % les dégâts d'Impulsion, d'Arc Tesla et des Drones Orbitaux", () => {
    const def = relayDef();
    const support = def.support;
    if (!support) {
      return;
    }
    expect(support.auraRadius).toBe(170);
    expect(support.damageTakenFactor).toBeCloseTo(0.75);
    expect(WEAPONS.pulse?.damage).toBe(16);
    expect(WEAPONS.teslaArc?.damage).toBe(11);
    expect(WEAPONS.orbitalDrones?.damage).toBe(16);

    const pulseGame = createGame({ seed: 102, autoSpawn: false, weaponId: "pulse" });
    const pulseHunter = spawnEnemy(pulseGame, "scrapDrone", 96, 0);
    const pulseRelay = spawnEnemy(pulseGame, "relay", 210, 0);
    pulseHunter.hp = 80;
    pulseHunter.maxHp = 80;
    const pulsePin = (): void => {
      pin(pulseHunter, 96, 0);
      pin(pulseRelay, 210, 0);
    };
    pulsePin();
    isolateHunterFromRelayTargeting(pulseGame, pulseHunter);
    refreshSupportAuras(pulseGame);
    expect(isSupportBuffed(pulseGame, pulseHunter)).toBe(true);
    const pulseDealt = waitForHpDrop(pulseGame, pulseHunter.id, 80, 90, pulsePin);
    expect(pulseDealt).toBeCloseTo(16 * 0.75);

    const teslaGame = createGame({ seed: 103, autoSpawn: false, weaponId: "teslaArc" });
    const teslaHunter = spawnEnemy(teslaGame, "scrapDrone", 96, 0);
    const teslaRelay = spawnEnemy(teslaGame, "relay", 210, 0);
    teslaHunter.hp = 80;
    teslaHunter.maxHp = 80;
    teslaRelay.hp = 200;
    teslaRelay.maxHp = 200;
    const teslaPin = (): void => {
      pin(teslaHunter, 96, 0);
      pin(teslaRelay, 210, 0);
    };
    teslaPin();
    isolateHunterFromRelayTargeting(teslaGame, teslaHunter);
    refreshSupportAuras(teslaGame);
    const teslaDealt = waitForHpDrop(teslaGame, teslaHunter.id, 80, 90, teslaPin);
    expect(teslaDealt).toBeCloseTo(11 * 0.75);

    const droneGame = createGame({ seed: 104, autoSpawn: false, weaponId: "orbitalDrones" });
    const droneHunter = spawnEnemy(droneGame, "scrapDrone", 70, 0);
    const droneRelay = spawnEnemy(droneGame, "relay", 200, 0);
    droneHunter.hp = 80;
    droneHunter.maxHp = 80;
    const dronePin = (): void => {
      pin(droneHunter, 70, 0);
      pin(droneRelay, 200, 0);
    };
    dronePin();
    refreshSupportAuras(droneGame);
    const droneDealt = waitForHpDrop(droneGame, droneHunter.id, 80, 120, dronePin);
    expect(droneDealt).toBeCloseTo(16 * 0.75);
  });

  it("accélère de 15 % un allié dans le rayon de 170 px", () => {
    const def = relayDef();
    const support = def.support;
    if (!support) {
      return;
    }
    expect(support.moveSpeedFactor).toBeCloseTo(1.15);

    const plain = createGame({ seed: 105, autoSpawn: false });
    plain.weapons = [];
    const plainHunter = spawnEnemy(plain, "scrapDrone", 240, 0);
    const plainStart = plainHunter.x;
    for (let i = 0; i < 30; i += 1) {
      stepGame(plain, idle(), FIXED_DT);
    }
    const plainTravel = plainStart - (liveEnemy(plain, plainHunter.id)?.x ?? plainStart);

    const buffed = createGame({ seed: 106, autoSpawn: false });
    buffed.weapons = [];
    const buffedHunter = spawnEnemy(buffed, "scrapDrone", 240, 0);
    const buffedRelay = spawnEnemy(buffed, "relay", 300, 0);
    const buffedStart = buffedHunter.x;
    for (let i = 0; i < 30; i += 1) {
      pin(buffedRelay, 300, 0);
      stepGame(buffed, idle(), FIXED_DT);
    }
    const moved = liveEnemy(buffed, buffedHunter.id);
    expect(moved).toBeDefined();
    if (!moved) {
      return;
    }
    const buffedTravel = buffedStart - moved.x;
    expect(buffedTravel).toBeGreaterThan(plainTravel * 1.1);
    expect(buffedTravel / plainTravel).toBeCloseTo(1.15, 1);
    expect(moved.supportBuffed).toBe(true);
  });

  it("n'applique l'aura qu'une seule fois si deux Relais se chevauchent", () => {
    const game = createGame({ seed: 107, autoSpawn: false, weaponId: "pulse" });
    const hunter = spawnEnemy(game, "scrapDrone", 96, 0);
    const first = spawnEnemy(game, "relay", 200, 40);
    const second = spawnEnemy(game, "relay", 200, -40);
    hunter.hp = 80;
    hunter.maxHp = 80;
    const pinAll = (): void => {
      pin(hunter, 96, 0);
      pin(first, 200, 40);
      pin(second, 200, -40);
    };
    pinAll();
    isolateHunterFromRelayTargeting(game, hunter);
    refreshSupportAuras(game);
    expect(isSupportBuffed(game, hunter)).toBe(true);
    expect(Math.hypot(hunter.x - first.x, hunter.y - first.y)).toBeLessThanOrEqual(170);
    expect(Math.hypot(hunter.x - second.x, hunter.y - second.y)).toBeLessThanOrEqual(170);

    const dealt = waitForHpDrop(game, hunter.id, 80, 90, pinAll);
    expect(dealt).toBeCloseTo(16 * 0.75);
    expect(dealt).toBeGreaterThan(16 * 0.5);

    const speedGame = createGame({ seed: 108, autoSpawn: false });
    speedGame.weapons = [];
    const speedHunter = spawnEnemy(speedGame, "scrapDrone", 240, 0);
    speedHunter.moveSpeed = ENEMIES.scrapDrone?.moveSpeed ?? speedHunter.moveSpeed;
    const speedA = spawnEnemy(speedGame, "relay", 300, 30);
    const speedB = spawnEnemy(speedGame, "relay", 300, -30);
    const startX = speedHunter.x;
    for (let i = 0; i < 30; i += 1) {
      pin(speedA, 300, 30);
      pin(speedB, 300, -30);
      stepGame(speedGame, idle(), FIXED_DT);
    }
    const moved = liveEnemy(speedGame, speedHunter.id);
    expect(moved).toBeDefined();
    if (!moved) {
      return;
    }

    const solo = createGame({ seed: 109, autoSpawn: false });
    solo.weapons = [];
    const soloHunter = spawnEnemy(solo, "scrapDrone", 240, 0);
    soloHunter.moveSpeed = ENEMIES.scrapDrone?.moveSpeed ?? soloHunter.moveSpeed;
    const soloRelay = spawnEnemy(solo, "relay", 300, 0);
    const soloStart = soloHunter.x;
    for (let i = 0; i < 30; i += 1) {
      pin(soloRelay, 300, 0);
      stepGame(solo, idle(), FIXED_DT);
    }
    const soloMoved = liveEnemy(solo, soloHunter.id);
    expect(soloMoved).toBeDefined();
    if (!soloMoved) {
      return;
    }
    expect(startX - moved.x).toBeCloseTo(soloStart - soloMoved.x, 5);
  });

  it("ne buffe ni lui-même ni un autre Relais", () => {
    const game = createGame({ seed: 110, autoSpawn: false, weaponId: "pulse" });
    const first = spawnEnemy(game, "relay", 96, 0);
    const second = spawnEnemy(game, "relay", 150, 0);
    first.hp = 80;
    first.maxHp = 80;
    second.hp = 80;
    second.maxHp = 80;
    const pinRelays = (): void => {
      pin(first, 96, 0);
      pin(second, 150, 0);
    };
    pinRelays();
    refreshSupportAuras(game);
    expect(isSupportBuffed(game, first)).toBe(false);
    expect(isSupportBuffed(game, second)).toBe(false);
    expect(first.supportBuffed).toBe(false);
    expect(second.supportBuffed).toBe(false);

    const dealt = waitForHpDrop(game, first.id, 80, 90, pinRelays);
    expect(dealt).toBeCloseTo(16);
  });

  it("retire le buff dès que le Relais meurt ou que l'allié sort du rayon", () => {
    const deathGame = createGame({ seed: 111, autoSpawn: false, weaponId: "pulse" });
    const hunter = spawnEnemy(deathGame, "scrapDrone", 96, 0);
    const relay = spawnEnemy(deathGame, "relay", 210, 0);
    hunter.hp = 80;
    hunter.maxHp = 80;
    const pinPair = (): void => {
      pin(hunter, 96, 0);
      const liveRelay = liveEnemy(deathGame, relay.id);
      if (liveRelay) {
        pin(liveRelay, 210, 0);
      }
    };
    pinPair();
    refreshSupportAuras(deathGame);
    expect(hunter.supportBuffed).toBe(true);

    relay.hp = 0;
    stepGame(deathGame, idle(), FIXED_DT);
    pin(hunter, 96, 0);
    refreshSupportAuras(deathGame);
    expect(isSupportBuffed(deathGame, hunter)).toBe(false);
    expect(hunter.supportBuffed).toBe(false);

    const afterDeath = waitForHpDrop(deathGame, hunter.id, hunter.hp, 90, () => {
      pin(hunter, 96, 0);
    });
    expect(afterDeath).toBeCloseTo(16);

    const rangeGame = createGame({ seed: 112, autoSpawn: false, weaponId: "pulse" });
    const rangeHunter = spawnEnemy(rangeGame, "scrapDrone", 96, 0);
    const rangeRelay = spawnEnemy(rangeGame, "relay", 210, 0);
    rangeHunter.hp = 80;
    rangeHunter.maxHp = 80;
    pin(rangeHunter, 96, 0);
    pin(rangeRelay, 210, 0);
    refreshSupportAuras(rangeGame);
    expect(rangeHunter.supportBuffed).toBe(true);

    pin(rangeHunter, 96, 0);
    pin(rangeRelay, 400, 0);
    refreshSupportAuras(rangeGame);
    expect(Math.hypot(rangeHunter.x - rangeRelay.x, rangeHunter.y - rangeRelay.y)).toBeGreaterThan(170);
    expect(isSupportBuffed(rangeGame, rangeHunter)).toBe(false);
    expect(rangeHunter.supportBuffed).toBe(false);

    isolateHunterFromRelayTargeting(rangeGame, rangeHunter);
    const afterLeave = waitForHpDrop(rangeGame, rangeHunter.id, 80, 90, () => {
      pin(rangeHunter, 96, 0);
      pin(rangeRelay, 400, 0);
    });
    expect(afterLeave).toBeCloseTo(16);
  });

  it("applique encore l'aura Relais au Broyeur et au Noyau Oméga", () => {
    const game = createGame({ seed: 2413, autoSpawn: false });
    game.weapons = [];
    const mini = spawnMiniBoss(game, 80, 0);
    const big = spawnBigBoss(game, 80, 90);
    const relay = spawnEnemy(game, "relay", 160, 40);
    expect(mini).not.toBeNull();
    expect(big).not.toBeNull();
    if (!mini || !big) {
      return;
    }
    pin(mini, 80, 0);
    pin(big, 80, 90);
    pin(relay, 160, 40);
    refreshSupportAuras(game);
    expect(mini.defId).toBe(MINI_BOSS_ENEMY_ID);
    expect(big.defId).toBe(BIG_BOSS_ENEMY_ID);
    expect(mini.supportBuffed).toBe(true);
    expect(big.supportBuffed).toBe(true);
    expect(isSupportBuffed(game, mini)).toBe(true);
    expect(isSupportBuffed(game, big)).toBe(true);

    pin(relay, 420, 40);
    refreshSupportAuras(game);
    expect(mini.supportBuffed).toBe(false);
    expect(big.supportBuffed).toBe(false);
  });

  it("droppe 5 XP et ne peut pas être Élite", () => {
    const relay = ENEMIES.relay;
    const sniper = ENEMIES.sniper;
    expect(relay).toBeDefined();
    expect(sniper).toBeDefined();
    if (!relay || !sniper) {
      return;
    }
    expect(relay.xp).toBe(5);
    expect(relay.xp).toBeGreaterThan(sniper.xp);
    expect(relay.canBeElite).toBe(false);
    expect(relay.shape).toBe("hexagon");
    expect(relay.behavior).toBe("support");
    expect(relay.moveSpeed).toBe(0);

    const game = createGame({ seed: 113, autoSpawn: false });
    const enemy = spawnEnemy(game, "relay", 40, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.kills).toBe(1);
    expect(game.gems[0]?.value).toBe(5);
  });

  it("cible le Relais en priorité même si un Chasseur est plus proche", () => {
    const pulseGame = createGame({ seed: 116, autoSpawn: false, weaponId: "pulse" });
    const pulseHunter = spawnEnemy(pulseGame, "scrapDrone", 80, 48);
    const pulseRelay = spawnEnemy(pulseGame, "relay", 160, 0);
    pulseHunter.moveSpeed = 0;
    pulseRelay.hp = 200;
    pulseRelay.maxHp = 200;
    stepGame(pulseGame, idle(), FIXED_DT);
    const shot = pulseGame.projectiles[0];
    expect(shot).toBeDefined();
    expect(shot?.vx ?? 0).toBeGreaterThan(0);
    expect(Math.abs(shot?.vy ?? 0)).toBeLessThan(40);

    let guard = 0;
    while (pulseRelay.hp === 200 && guard < 90) {
      pin(pulseHunter, 80, 48);
      pin(pulseRelay, 160, 0);
      stepGame(pulseGame, idle(), FIXED_DT);
      guard += 1;
    }
    expect(pulseRelay.hp).toBeLessThan(200);
    expect(pulseHunter.hp).toBe(pulseHunter.maxHp);

    const teslaGame = createGame({ seed: 117, autoSpawn: false, weaponId: "teslaArc" });
    const teslaHunter = spawnEnemy(teslaGame, "scrapDrone", -80, 0);
    const teslaRelay = spawnEnemy(teslaGame, "relay", 160, 0);
    teslaHunter.moveSpeed = 0;
    teslaRelay.hp = 200;
    teslaRelay.maxHp = 200;
    stepGame(teslaGame, idle(), FIXED_DT);
    expect(teslaRelay.hp).toBeLessThan(200);
    expect(teslaHunter.hp).toBe(teslaHunter.maxHp);
    expect(teslaGame.chains[0]?.points[1]?.x).toBeCloseTo(160);
  });
});
