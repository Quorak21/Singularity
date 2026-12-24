import { describe, expect, it } from "vitest";
import { ENEMIES } from "../src/data";
import { dropJammerZone } from "../src/engine/jammer";
import { FIXED_DT } from "../src/engine/loop";
import { createGame, spawnEnemy, stepGame } from "../src/engine/simulation";
import type { GameState, JammerZone } from "../src/engine/types";

function idle(dash = false) {
  return { x: 0, y: 0, dash };
}

function jammerDef() {
  const def = ENEMIES.jammer;
  expect(def).toBeDefined();
  if (!def?.zone) {
    throw new Error("Définition Brouilleur manquante");
  }
  return def;
}

function distToPlayer(game: GameState, x: number, y: number): number {
  return Math.hypot(game.player.x - x, game.player.y - y);
}

function liveJammer(game: GameState, id: number) {
  return game.enemies.find((enemy) => enemy.id === id && enemy.hp > 0);
}

function stepMs(
  game: GameState,
  durationMs: number,
  input: { x: number; y: number; dash?: boolean } = idle(),
): void {
  const steps = Math.ceil(durationMs / (FIXED_DT * 1000));
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, { x: input.x, y: input.y, dash: input.dash ?? false }, FIXED_DT);
  }
}

function pin(entity: { x: number; y: number }, x: number, y: number): void {
  entity.x = x;
  entity.y = y;
}

function placeActiveZone(game: GameState, x: number, y: number, radius?: number): JammerZone {
  const def = jammerDef();
  const zoneDef = def.zone;
  if (!zoneDef) {
    throw new Error("Zone Brouilleur manquante");
  }
  const zone = dropJammerZone(game, x, y, zoneDef);
  zone.phase = "active";
  zone.remainingMs = zoneDef.durationMs;
  if (radius !== undefined) {
    zone.radius = radius;
  }
  return zone;
}

describe("Brouilleur / Zone", () => {
  it("se place à mi-distance puis maintient cette distance", () => {
    const game = createGame({ seed: 121, autoSpawn: false });
    game.weapons = [];
    const def = jammerDef();
    const zone = def.zone;
    if (!zone) {
      return;
    }
    const jammer = spawnEnemy(game, "jammer", 520, 0);
    const startDist = distToPlayer(game, jammer.x, jammer.y);

    for (let i = 0; i < 420; i += 1) {
      stepGame(game, idle(), FIXED_DT);
    }

    const held = liveJammer(game, jammer.id);
    expect(held).toBeDefined();
    if (!held) {
      return;
    }
    const heldDist = distToPlayer(game, held.x, held.y);
    expect(heldDist).toBeLessThan(startDist);
    expect(heldDist).toBeGreaterThanOrEqual(zone.preferredRange - zone.rangeSlack - 10);
    expect(heldDist).toBeLessThanOrEqual(zone.preferredRange + zone.rangeSlack + 10);
    expect(heldDist).toBeGreaterThanOrEqual(190);
    expect(heldDist).toBeLessThanOrEqual(250);
  });

  it("dépose une zone télégraphiée puis active, sans dégâts ni slow pendant le télégraphe", () => {
    const game = createGame({ seed: 122, autoSpawn: false });
    game.weapons = [];
    const def = jammerDef();
    const zoneDef = def.zone;
    if (!zoneDef) {
      return;
    }
    const jammer = spawnEnemy(game, "jammer", zoneDef.preferredRange, 0);
    const hp = game.player.hp;

    let dropped: JammerZone | undefined;
    for (let i = 0; i < 90; i += 1) {
      pin(jammer, zoneDef.preferredRange, 0);
      pin(game.player, 0, 0);
      stepGame(game, idle(), FIXED_DT);
      dropped = game.jammerZones[0];
      if (dropped) {
        break;
      }
    }

    expect(dropped).toBeDefined();
    if (!dropped) {
      return;
    }
    expect(dropped.phase).toBe("telegraph");
    expect(dropped.radius).toBe(zoneDef.radius);
    expect(Math.hypot(dropped.x - game.player.x, dropped.y - game.player.y)).toBeLessThan(2);

    const telegraphSteps = Math.floor((zoneDef.telegraphMs - 40) / (FIXED_DT * 1000));
    const startX = game.player.x;
    for (let i = 0; i < telegraphSteps; i += 1) {
      pin(jammer, zoneDef.preferredRange, 0);
      stepGame(game, { x: 1, y: 0 }, FIXED_DT);
    }

    const telegraphZone = game.jammerZones[0];
    expect(telegraphZone?.phase).toBe("telegraph");
    expect(game.player.hp).toBe(hp);
    const telegraphTravel = game.player.x - startX;
    expect(telegraphTravel).toBeGreaterThan(game.player.moveSpeed * FIXED_DT * telegraphSteps * 0.92);

    pin(game.player, dropped.x, dropped.y);
    let activated = false;
    for (let i = 0; i < 20; i += 1) {
      pin(jammer, zoneDef.preferredRange, 0);
      pin(game.player, dropped.x, dropped.y);
      stepGame(game, idle(), FIXED_DT);
      if (game.jammerZones[0]?.phase === "active") {
        activated = true;
        break;
      }
    }
    expect(activated).toBe(true);
    expect(game.player.hp).toBe(hp);

    const activeZone = game.jammerZones[0];
    expect(activeZone).toBeDefined();
    if (!activeZone) {
      return;
    }
    expect(activeZone.remainingMs).toBeGreaterThan(zoneDef.durationMs - 80);
    expect(activeZone.remainingMs).toBeLessThanOrEqual(zoneDef.durationMs);

    jammer.hp = 0;
    pin(game.player, 400, 0);
    stepMs(game, zoneDef.durationMs + 40);
    expect(game.jammerZones).toHaveLength(0);
  });

  it("inflige 8 PV toutes les 500 ms dans une zone active", () => {
    const game = createGame({ seed: 123, autoSpawn: false });
    game.weapons = [];
    const def = jammerDef();
    const zoneDef = def.zone;
    if (!zoneDef) {
      return;
    }
    placeActiveZone(game, 0, 0);
    const hp = game.player.hp;

    stepMs(game, zoneDef.tickIntervalMs - 40);
    expect(game.player.hp).toBe(hp);

    stepMs(game, 80);
    expect(game.player.hp).toBe(hp - zoneDef.tickDamage);

    stepMs(game, zoneDef.tickIntervalMs);
    expect(game.player.hp).toBe(hp - zoneDef.tickDamage * 2);
  });

  it("respecte le dash et le mode invincible pour les dégâts de zone", () => {
    const dashGame = createGame({ seed: 124, autoSpawn: false });
    dashGame.weapons = [];
    placeActiveZone(dashGame, 0, 0);
    dashGame.jammerTickMs = 490;
    const dashHp = dashGame.player.hp;
    stepGame(dashGame, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(dashGame.player.dashing).toBe(true);
    expect(dashGame.player.hp).toBe(dashHp);

    const invGame = createGame({ seed: 125, autoSpawn: false });
    invGame.weapons = [];
    invGame.invincible = true;
    placeActiveZone(invGame, 0, 0);
    const invHp = invGame.player.hp;
    stepMs(invGame, 1200);
    expect(invGame.player.hp).toBe(invHp);
    expect(invGame.status).toBe("playing");
  });

  it("ralentit de 25 % dans une zone active sans cumuler deux zones", () => {
    const free = createGame({ seed: 126, autoSpawn: false });
    free.weapons = [];
    stepMs(free, 1000, { x: 1, y: 0 });
    const freeTravel = free.player.x;

    const slowed = createGame({ seed: 127, autoSpawn: false });
    slowed.weapons = [];
    placeActiveZone(slowed, 0, 0, 400);
    slowed.player.hp = 10_000;
    slowed.player.maxHp = 10_000;
    stepMs(slowed, 1000, { x: 1, y: 0 });
    expect(slowed.player.x).toBeGreaterThan(freeTravel * 0.7);
    expect(slowed.player.x).toBeLessThan(freeTravel * 0.8);
    expect(slowed.player.x).toBeCloseTo(freeTravel * 0.75, 0);

    const overlap = createGame({ seed: 128, autoSpawn: false });
    overlap.weapons = [];
    placeActiveZone(overlap, 0, 0, 400);
    placeActiveZone(overlap, 8, 0, 400);
    overlap.player.hp = 10_000;
    overlap.player.maxHp = 10_000;
    stepMs(overlap, 1000, { x: 1, y: 0 });
    expect(overlap.player.x).toBeCloseTo(slowed.player.x, 5);
    expect(overlap.player.x).toBeGreaterThan(freeTravel * 0.7);
  });

  it("laisse le dash à vitesse normale dans une zone active", () => {
    const free = createGame({ seed: 129, autoSpawn: false });
    free.weapons = [];
    stepGame(free, { x: 1, y: 0, dash: true }, FIXED_DT);
    const freeDash = free.player.x;

    const jammed = createGame({ seed: 130, autoSpawn: false });
    jammed.weapons = [];
    placeActiveZone(jammed, 0, 0);
    stepGame(jammed, { x: 1, y: 0, dash: true }, FIXED_DT);
    expect(jammed.player.dashing).toBe(true);
    expect(jammed.player.x).toBeCloseTo(freeDash, 5);
  });

  it("laisse la zone au sol après la mort du Brouilleur puis la retire à expiration", () => {
    const game = createGame({ seed: 131, autoSpawn: false });
    game.weapons = [];
    const def = jammerDef();
    const zoneDef = def.zone;
    if (!zoneDef) {
      return;
    }
    const jammer = spawnEnemy(game, "jammer", zoneDef.preferredRange, 0);

    let dropped = false;
    for (let i = 0; i < 90; i += 1) {
      pin(jammer, zoneDef.preferredRange, 0);
      pin(game.player, 0, 0);
      stepGame(game, idle(), FIXED_DT);
      if (game.jammerZones.length > 0) {
        dropped = true;
        break;
      }
    }
    expect(dropped).toBe(true);

    jammer.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(liveJammer(game, jammer.id)).toBeUndefined();
    expect(game.jammerZones.length).toBeGreaterThan(0);

    pin(game.player, 400, 0);
    stepMs(game, zoneDef.telegraphMs + zoneDef.durationMs + 80);
    expect(game.jammerZones).toHaveLength(0);
  });

  it("respecte les i-frames de contact pour les dégâts de zone", () => {
    const game = createGame({ seed: 133, autoSpawn: false });
    game.weapons = [];
    placeActiveZone(game, 0, 0);
    game.player.invulnMs = 650;
    game.player.invulnFromZone = false;
    game.jammerTickMs = 490;
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp);
    expect(game.jammerTickMs).toBeGreaterThanOrEqual(500);
  });

  it("ouvre des i-frames après un tick de zone", () => {
    const game = createGame({ seed: 136, autoSpawn: false });
    game.weapons = [];
    placeActiveZone(game, 0, 0);
    game.jammerTickMs = 490;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(92);
    expect(game.player.invulnMs).toBeGreaterThan(0);
    expect(game.player.invulnFromZone).toBe(true);

    spawnEnemy(game, "scrapDrone", 0, 0);
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp);
  });

  it("conserve le timer de tick en sortant brièvement de la zone", () => {
    const game = createGame({ seed: 137, autoSpawn: false });
    game.weapons = [];
    const zone = placeActiveZone(game, 0, 0);
    pin(game.player, 0, 0);
    stepMs(game, 400);
    expect(game.player.hp).toBe(100);
    expect(game.jammerTickMs).toBeGreaterThan(350);

    pin(game.player, zone.radius + game.player.radius + 8, 0);
    stepGame(game, idle(), FIXED_DT);
    expect(game.jammerTickMs).toBeGreaterThan(350);

    pin(game.player, 0, 0);
    stepMs(game, 120);
    expect(game.player.hp).toBe(92);
  });

  it("touche l'exo-squelette dès que le corps entre dans la zone", () => {
    const game = createGame({ seed: 134, autoSpawn: false });
    game.weapons = [];
    const zone = placeActiveZone(game, 0, 0);
    game.player.x = zone.radius + game.player.radius - 2;
    game.player.y = 0;
    game.jammerTickMs = 490;
    const hp = game.player.hp;
    stepGame(game, idle(), FIXED_DT);
    expect(game.player.hp).toBe(hp - 8);
  });

  it("gèle les zones pendant le level-up", () => {
    const game = createGame({ seed: 135, autoSpawn: false });
    game.weapons = [];
    const zone = placeActiveZone(game, 0, 0);
    const remaining = zone.remainingMs;
    game.gems.push({ id: 99, x: 0, y: 0, value: 10, radius: 6 });
    stepGame(game, idle(), FIXED_DT);
    expect(game.status).toBe("levelup");
    const frozen = game.jammerZones[0]?.remainingMs;
    expect(frozen).toBeDefined();
    stepGame(game, idle(), FIXED_DT);
    expect(game.jammerZones[0]?.remainingMs).toBe(frozen);
    expect(remaining).toBeGreaterThan(0);
  });

  it("droppe 5 XP et ne peut pas être Élite", () => {
    const jammer = ENEMIES.jammer;
    const relay = ENEMIES.relay;
    expect(jammer).toBeDefined();
    expect(relay).toBeDefined();
    if (!jammer || !relay) {
      return;
    }
    expect(jammer.xp).toBe(5);
    expect(jammer.canBeElite).toBe(false);
    expect(jammer.shape).toBe("octagon");
    expect(jammer.behavior).toBe("jam");
    expect(jammer.zone?.tickDamage).toBe(8);
    expect(jammer.zone?.tickIntervalMs).toBe(500);
    expect(jammer.zone?.slowFactor).toBe(0.75);
    expect(jammer.zone?.telegraphMs).toBe(600);
    expect(jammer.zone?.durationMs).toBe(5000);
    expect(jammer.zone?.dropCooldownMs).toBe(4500);
    expect(jammer.zone?.radius).toBe(65);

    const game = createGame({ seed: 132, autoSpawn: false });
    const enemy = spawnEnemy(game, "jammer", 40, 0);
    enemy.hp = 0;
    stepGame(game, idle(), FIXED_DT);
    expect(game.kills).toBe(1);
    expect(game.gems[0]?.value).toBe(5);
  });
});
