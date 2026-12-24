import {
  MAX_EQUIPPED_WEAPONS,
  RARITIES,
  RARITY_ORDER,
  UPGRADE_CHOICE_COUNT,
  WEAPON_EQUIP_OFFERS,
  WEAPON_UPGRADE_POOLS,
  WEAPONS,
  formatUpgradeEffect,
} from "../data";
import type {
  LevelUpChoice,
  PieceUpgradePool,
  RarityDef,
  RarityUpgradeOption,
  UpgradeEffect,
} from "../data/types";
import type { GameState, WeaponRuntime } from "./types";

function rollRarity(state: GameState): RarityDef {
  const total = RARITY_ORDER.reduce((sum, id) => sum + RARITIES[id].weight, 0);
  let ticket = state.rng.next() * total;
  for (const id of RARITY_ORDER) {
    const rarity = RARITIES[id];
    ticket -= rarity.weight;
    if (ticket <= 0) {
      return rarity;
    }
  }
  return RARITIES.ordinary;
}

function pickOptions(
  state: GameState,
  pool: Array<RarityUpgradeOption>,
  count: number,
): Array<RarityUpgradeOption> {
  const bag = [...pool];
  const picked: Array<RarityUpgradeOption> = [];
  while (picked.length < count && bag.length > 0) {
    const index = Math.floor(state.rng.next() * bag.length);
    const option = bag.splice(index, 1)[0];
    if (option) {
      picked.push(option);
    }
  }
  return picked;
}

function describeEffects(effects: Array<UpgradeEffect>): string {
  return effects.map((effect) => formatUpgradeEffect(effect.stat, effect.amount, effect.mode)).join(" · ");
}

function ownedWeaponPools(state: GameState): Array<{ weapon: WeaponRuntime; pool: PieceUpgradePool }> {
  const owned: Array<{ weapon: WeaponRuntime; pool: PieceUpgradePool }> = [];
  for (const weapon of state.weapons) {
    const pool = WEAPON_UPGRADE_POOLS[weapon.id];
    if (pool) {
      owned.push({ weapon, pool });
    }
  }
  return owned;
}

function choiceSignature(choice: LevelUpChoice): string {
  const effects = [...choice.effects]
    .map((effect) => `${effect.stat}:${effect.amount}:${effect.mode}`)
    .sort()
    .join(",");
  return `${choice.kind}|${choice.pieceId}|${effects}`;
}

function signatureCount(choices: Array<LevelUpChoice>, signature: string): number {
  return choices.filter((choice) => choiceSignature(choice) === signature).length;
}

function buildWeaponUpgrade(
  state: GameState,
  weapon: WeaponRuntime,
  rarity: RarityDef,
  options: Array<RarityUpgradeOption>,
): LevelUpChoice {
  const effects = options.map((option) => ({
    stat: option.stat,
    amount: option.amount,
    mode: option.mode,
  }));
  state.upgradeSeq += 1;
  return {
    id: `upgrade-${weapon.id}-${state.upgradeSeq}`,
    kind: "weapon-upgrade",
    name: weapon.name,
    description: describeEffects(effects),
    pieceKind: "weapon",
    pieceId: weapon.id,
    rarity: rarity.id,
    fromLevel: weapon.level,
    toLevel: weapon.level + 1,
    effects,
  };
}

function rollWeaponUpgrade(state: GameState, weapon: WeaponRuntime, pool: PieceUpgradePool): LevelUpChoice {
  const rarity = rollRarity(state);
  const options = pickOptions(state, pool.byRarity[rarity.id], rarity.bonusCount);
  return buildWeaponUpgrade(state, weapon, rarity, options);
}

function combinations<T>(items: Array<T>, count: number): Array<Array<T>> {
  if (count <= 0) {
    return [[]];
  }
  if (items.length < count) {
    return [];
  }

  const result: Array<Array<T>> = [];
  const walk = (start: number, acc: Array<T>): void => {
    if (acc.length === count) {
      result.push([...acc]);
      return;
    }
    for (let index = start; index < items.length; index += 1) {
      const item = items[index];
      if (item === undefined) {
        continue;
      }
      acc.push(item);
      walk(index + 1, acc);
      acc.pop();
    }
  };
  walk(0, []);
  return result;
}

function orderedWeaponPools(
  weaponPools: Array<{ weapon: WeaponRuntime; pool: PieceUpgradePool }>,
  choices: Array<LevelUpChoice>,
): Array<{ weapon: WeaponRuntime; pool: PieceUpgradePool }> {
  const first = choices[0];
  const second = choices[1];
  if (!first || !second) {
    return weaponPools;
  }
  if (choiceSignature(first) !== choiceSignature(second)) {
    return weaponPools;
  }
  const repeatedId = first.pieceId;
  const others = weaponPools.filter((entry) => entry.weapon.id !== repeatedId);
  return others.length > 0 ? [...others, ...weaponPools.filter((entry) => entry.weapon.id === repeatedId)] : weaponPools;
}

function rollDistinctWeaponUpgrade(
  state: GameState,
  weaponPools: Array<{ weapon: WeaponRuntime; pool: PieceUpgradePool }>,
  choices: Array<LevelUpChoice>,
): LevelUpChoice | null {
  const pools = orderedWeaponPools(weaponPools, choices);
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const picked = pools[Math.floor(state.rng.next() * pools.length)];
    if (!picked) {
      break;
    }
    const candidate = rollWeaponUpgrade(state, picked.weapon, picked.pool);
    if (signatureCount(choices, choiceSignature(candidate)) < 2) {
      return candidate;
    }
  }

  for (const picked of pools) {
    for (const rarityId of RARITY_ORDER) {
      const rarity = RARITIES[rarityId];
      for (const options of combinations(picked.pool.byRarity[rarityId], rarity.bonusCount)) {
        const candidate = buildWeaponUpgrade(state, picked.weapon, rarity, options);
        if (signatureCount(choices, choiceSignature(candidate)) < 2) {
          return candidate;
        }
      }
    }
  }

  return null;
}

function availableNewWeaponOffers(state: GameState): Array<LevelUpChoice> {
  if (state.weapons.length >= MAX_EQUIPPED_WEAPONS) {
    return [];
  }
  const equipped = new Set(state.weapons.map((weapon) => weapon.id));
  return WEAPON_EQUIP_OFFERS.filter((offer) => WEAPONS[offer.pieceId] && !equipped.has(offer.pieceId));
}

export function rollLevelUpChoices(state: GameState): Array<LevelUpChoice> {
  const choices: Array<LevelUpChoice> = [];
  const newWeapons = availableNewWeaponOffers(state);
  if (newWeapons.length > 0) {
    const offer = newWeapons[Math.floor(state.rng.next() * newWeapons.length)];
    if (offer) {
      choices.push(offer);
    }
  }

  const weaponPools = ownedWeaponPools(state);
  while (choices.length < UPGRADE_CHOICE_COUNT && weaponPools.length > 0) {
    const candidate = rollDistinctWeaponUpgrade(state, weaponPools, choices);
    if (!candidate) {
      break;
    }
    choices.push(candidate);
  }

  return choices;
}

function applyEffect(weapon: WeaponRuntime, effect: UpgradeEffect): void {
  switch (effect.stat) {
    case "damage":
      weapon.damage += effect.amount;
      break;
    case "fireRate":
      weapon.fireRate *= 1 + effect.amount;
      break;
    case "range":
      weapon.range += effect.amount;
      break;
    case "projectileSpeed":
      weapon.projectileSpeed += effect.amount;
      break;
    case "bounceRange":
      weapon.bounceRange += effect.amount;
      break;
    case "burst":
      weapon.extraProjectiles += effect.amount;
      break;
    case "pierce":
      weapon.pierce += effect.amount;
      break;
    case "bounceCount":
      weapon.bounceCount += effect.amount;
      break;
    case "chainCount":
      weapon.chainCount += effect.amount;
      break;
    case "orbitRadius":
      weapon.orbitRadius += effect.amount;
      break;
    case "rotationSpeed":
      weapon.rotationSpeed *= 1 + effect.amount;
      break;
    case "droneCount":
      weapon.droneCount += effect.amount;
      break;
    case "droneSize":
      weapon.droneRadius += effect.amount;
      break;
    default:
      break;
  }
}

export function applyLevelUpChoice(state: GameState, choice: LevelUpChoice): boolean {
  if (choice.kind === "weapon") {
    return true;
  }
  if (choice.kind !== "weapon-upgrade") {
    return false;
  }
  const weapon = state.weapons.find((entry) => entry.id === choice.pieceId);
  if (!weapon) {
    return false;
  }
  for (const effect of choice.effects) {
    applyEffect(weapon, effect);
  }
  weapon.level = choice.toLevel;
  return true;
}
