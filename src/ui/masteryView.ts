import {
  WEAPONS,
  WEAPON_MASTERY_MAX_LEVEL,
  WEAPON_SELECT_ORDER,
  computeSharedBonuses,
  deriveOverclockProgress,
  masteryXpRequiredForLevel,
  nextMasteryMilestone,
  overclockNeonLabel,
  overclockVisualTier,
  unlockedMasteryMilestones,
  weaponMasteryDamageBonus,
  weaponOverclockDamageBonus,
  weaponOverclockLevel,
} from "../data";
import type { SharedAccountBonuses, WeaponMasteryProgress } from "../data";
import type { GameState, WeaponRuntime } from "../engine/types";
import { clamp01 } from "./format";

export function formatPercent(value: number): string {
  const pct = Math.round(value * 1000) / 10;
  return `${pct} %`;
}

export function formatSharedBonuses(bonuses: SharedAccountBonuses): Array<string> {
  const lines: Array<string> = [];
  if (bonuses.weaponDamage > 0) {
    lines.push(`Dégâts +${formatPercent(bonuses.weaponDamage)}`);
  }
  if (bonuses.weaponRange > 0) {
    lines.push(`Portée +${formatPercent(bonuses.weaponRange)}`);
  }
  if (bonuses.attackSpeed > 0) {
    lines.push(`Cadence +${formatPercent(bonuses.attackSpeed)}`);
  }
  if (bonuses.runXp > 0) {
    lines.push(`XP de run +${formatPercent(bonuses.runXp)}`);
  }
  if (bonuses.moveSpeed > 0) {
    lines.push(`Vitesse +${formatPercent(bonuses.moveSpeed)}`);
  }
  if (bonuses.pickupRadius > 0) {
    lines.push(`Ramassage +${bonuses.pickupRadius} px`);
  }
  return lines;
}

export function masteryProgressRatio(progress: WeaponMasteryProgress): number {
  if (progress.level >= WEAPON_MASTERY_MAX_LEVEL) {
    const overclock = deriveOverclockProgress(progress.overclockXp);
    return overclock.nextLevelXp <= 0 ? 1 : clamp01(overclock.currentLevelXp / overclock.nextLevelXp);
  }
  const needed = masteryXpRequiredForLevel(progress.level);
  return needed <= 0 ? 1 : clamp01(progress.xp / needed);
}

export function formatWeaponMasteryDamageBonus(level: number): string {
  return `+${formatPercent(weaponMasteryDamageBonus(level))} dégâts arme`;
}

export function formatWeaponOverclockDamageBonus(overclockLevel: number): string {
  return `+${formatPercent(weaponOverclockDamageBonus(overclockLevel))} OC`;
}

export function formatWeaponDisplayName(
  name: string,
  progress: WeaponMasteryProgress | undefined,
): string {
  if (!progress) {
    return name;
  }
  const overclockLevel = weaponOverclockLevel(progress);
  return overclockLevel > 0 ? `${name} OC ${overclockLevel}` : name;
}

export function formatMasteryLine(progress: WeaponMasteryProgress): string {
  if (progress.level >= WEAPON_MASTERY_MAX_LEVEL) {
    const overclock = deriveOverclockProgress(progress.overclockXp);
    return `Nv ${WEAPON_MASTERY_MAX_LEVEL} · OC ${overclock.overclockLevel}`;
  }
  const needed = masteryXpRequiredForLevel(progress.level);
  const milestone = nextMasteryMilestone(progress.level);
  const next = milestone === null ? "cap 100" : `prochain palier Nv ${milestone}`;
  return `Nv ${progress.level} · ${progress.xp} / ${needed} XP · ${next}`;
}

export function formatOverclockLine(progress: WeaponMasteryProgress): string | null {
  if (progress.level < WEAPON_MASTERY_MAX_LEVEL) {
    return null;
  }
  const overclock = deriveOverclockProgress(progress.overclockXp);
  const neon = overclockNeonLabel(overclockVisualTier(overclock.overclockLevel));
  const next = `OC ${overclock.overclockLevel + 1}`;
  const neonPart = neon === null ? "" : ` · ${neon}`;
  return `${overclock.currentLevelXp} / ${overclock.nextLevelXp} XP Overclock · ${next}${neonPart}`;
}

export function formatWeaponRunStats(weapon: WeaponRuntime): string {
  if (weapon.kind === "orbit") {
    return `Dégâts ${formatStat(weapon.damage)} · Rotation ${formatStat(weapon.rotationSpeed)} · Orbite ${formatStat(weapon.orbitRadius)} px · Drones ${Math.floor(weapon.droneCount)}`;
  }
  if (weapon.kind === "chain") {
    return `Dégâts ${formatStat(weapon.damage)} · Cadence ${formatStat(weapon.fireRate)} · Portée ${formatStat(weapon.range)} px · Chaînes ${Math.max(1, weapon.chainCount)} · Rebonds ${weapon.bounceCount}`;
  }
  return `Dégâts ${formatStat(weapon.damage)} · Cadence ${formatStat(weapon.fireRate)} · Portée ${formatStat(weapon.range)} px · Projectiles ${1 + weapon.extraProjectiles}`;
}

function formatStat(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

export function titleMasteryRows(
  weapons: Record<string, WeaponMasteryProgress>,
): Array<{
  id: string;
  name: string;
  line: string;
  bonus: string;
  overclockBonus: string | null;
  overclockLine: string | null;
  ratio: number;
  overclock: boolean;
}> {
  return WEAPON_SELECT_ORDER.flatMap((weaponId) => {
    const def = WEAPONS[weaponId];
    const progress = weapons[weaponId];
    if (!def || !progress) {
      return [];
    }
    const atCap = progress.level >= WEAPON_MASTERY_MAX_LEVEL;
    return [
      {
        id: weaponId,
        name: formatWeaponDisplayName(def.name, progress),
        line: formatMasteryLine(progress),
        bonus: formatWeaponMasteryDamageBonus(progress.level),
        overclockBonus: atCap ? formatWeaponOverclockDamageBonus(weaponOverclockLevel(progress)) : null,
        overclockLine: formatOverclockLine(progress),
        ratio: masteryProgressRatio(progress),
        overclock: atCap,
      },
    ];
  });
}

export function gameOverMasteryLines(state: GameState): Array<string> {
  return state.weapons.flatMap((weapon) => {
    const start = state.masteryAtRunStart[weapon.id];
    const current = state.weaponMastery[weapon.id];
    if (!start || !current) {
      return [];
    }
    const gained = state.masteryXpGained[weapon.id] ?? 0;
    const overclockGained = state.overclockXpGained[weapon.id] ?? 0;
    const parts = [`${formatWeaponDisplayName(weapon.name, current)} · +${gained} XP maîtrise`];
    if (current.level > start.level) {
      parts.push(`Nv ${start.level} → ${current.level}`);
    }
    const milestones = unlockedMasteryMilestones(start.level, current.level);
    if (milestones.length > 0) {
      parts.push(`paliers ${milestones.map((level) => `Nv ${level}`).join(", ")}`);
    }
    if (overclockGained > 0 || current.overclockXp > start.overclockXp) {
      const startOc = weaponOverclockLevel(start);
      const currentOc = weaponOverclockLevel(current);
      parts.push(`+${overclockGained} XP Overclock`);
      if (currentOc > startOc) {
        parts.push(`OC ${startOc} → ${currentOc}`);
      }
    }
    return [parts.join(" · ")];
  });
}

export function liveSharedBonuses(
  source: Pick<GameState, "weaponMastery"> | { weaponMastery: Record<string, WeaponMasteryProgress> },
): SharedAccountBonuses {
  return computeSharedBonuses(source.weaponMastery);
}
