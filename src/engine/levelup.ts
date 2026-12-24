import {
  MAX_EQUIPPED_WEAPONS,
  RARITIES,
  RARITY_ORDER,
  UPGRADE_CHOICE_COUNT,
  UPGRADE_STATS,
  WEAPON_EQUIP_OFFERS,
  WEAPON_UPGRADE_POOLS,
  WEAPONS,
  formatUpgradeEffect,
} from "../data";
import type {
  LevelUpChoice,
  PieceUpgradePool,
  RarityDef,
  UpgradeEffect,
  UpgradeStatId,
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
  return RARITIES.common;
}

function statsForRarity(pool: PieceUpgradePool, rarity: RarityDef): Array<UpgradeStatId> {
  if (!rarity.allowExtraStats) {
    return [...pool.coreStats];
  }
  return [...pool.coreStats, ...pool.extraStats];
}

function pickStats(state: GameState, pool: Array<UpgradeStatId>, count: number): Array<UpgradeStatId> {
  const bag = [...pool];
  const picked: Array<UpgradeStatId> = [];
  while (picked.length < count && bag.length > 0) {
    const index = Math.floor(state.rng.next() * bag.length);
    const stat = bag.splice(index, 1)[0];
    if (stat) {
      picked.push(stat);
    }
  }
  return picked;
}

function effectForStat(stat: UpgradeStatId, rarity: RarityDef): UpgradeEffect {
  const def = UPGRADE_STATS[stat];
  if (def.mode === "flat") {
    return { stat, amount: rarity.flatBonus, mode: "flat" };
  }
  return { stat, amount: def.baseAmount * rarity.power, mode: "percent" };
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

function rollWeaponUpgrade(state: GameState, weapon: WeaponRuntime, pool: PieceUpgradePool): LevelUpChoice {
  const rarity = rollRarity(state);
  const stats = pickStats(state, statsForRarity(pool, rarity), rarity.bonusCount);
  const effects = stats.map((stat) => effectForStat(stat, rarity));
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
    const picked = weaponPools[Math.floor(state.rng.next() * weaponPools.length)];
    if (!picked) {
      break;
    }
    choices.push(rollWeaponUpgrade(state, picked.weapon, picked.pool));
  }

  return choices;
}

function applyEffect(weapon: WeaponRuntime, effect: UpgradeEffect): void {
  switch (effect.stat) {
    case "damage":
      weapon.damage *= 1 + effect.amount;
      break;
    case "fireRate":
      weapon.fireRate *= 1 + effect.amount;
      break;
    case "range":
      weapon.range *= 1 + effect.amount;
      break;
    case "bounceRange":
      weapon.bounceRange *= 1 + effect.amount;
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
