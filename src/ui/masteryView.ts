import {
  CHASSIS,
  CHASSIS_MASTERY_MAX_LEVEL,
  CHASSIS_SELECT_ORDER,
  WEAPONS,
  WEAPON_MASTERY_MAX_LEVEL,
  WEAPON_SELECT_ORDER,
  chassisEffectiveRunStats,
  chassisMasteryHpBonus,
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
import type { ChassisMasteryProgress, SharedAccountBonuses, WeaponMasteryProgress } from "../data";
import type { GameState, WeaponRuntime } from "../engine/types";
import { clamp01, formatUiNumber } from "./format";

export function formatPercent(value: number): string {
  return `${formatUiNumber(value * 100)} %`;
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
    lines.push(`Ramassage +${formatUiNumber(bonuses.pickupRadius)} px`);
  }
  if (bonuses.maxHp > 0) {
    lines.push(`PV max +${formatUiNumber(bonuses.maxHp)}`);
  }
  if (bonuses.dashCooldownReduction > 0) {
    lines.push(`Dash -${formatPercent(bonuses.dashCooldownReduction)}`);
  }
  if (bonuses.damageReduction > 0) {
    lines.push(`Réduction ${formatPercent(bonuses.damageReduction)}`);
  }
  return lines;
}

export function chassisMasteryProgressRatio(progress: ChassisMasteryProgress): number {
  if (progress.level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return 1;
  }
  const needed = masteryXpRequiredForLevel(progress.level);
  return needed <= 0 ? 1 : clamp01(progress.xp / needed);
}

export function formatChassisMasteryLine(progress: ChassisMasteryProgress): string {
  if (progress.level >= CHASSIS_MASTERY_MAX_LEVEL) {
    return `Nv ${CHASSIS_MASTERY_MAX_LEVEL} · cap 100`;
  }
  const needed = masteryXpRequiredForLevel(progress.level);
  const milestone = nextMasteryMilestone(progress.level);
  const next = milestone === null ? "cap 100" : `prochain palier Nv ${milestone}`;
  return `Nv ${progress.level} · ${formatUiNumber(progress.xp, 0)} / ${formatUiNumber(needed, 0)} XP · ${next}`;
}

export function formatChassisHpBonus(level: number): string {
  return `+${formatPercent(chassisMasteryHpBonus(level))} PV max`;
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
  return `Nv ${progress.level} · ${formatUiNumber(progress.xp, 0)} / ${formatUiNumber(needed, 0)} XP · ${next}`;
}

export function formatOverclockLine(progress: WeaponMasteryProgress): string | null {
  if (progress.level < WEAPON_MASTERY_MAX_LEVEL) {
    return null;
  }
  const overclock = deriveOverclockProgress(progress.overclockXp);
  const neon = overclockNeonLabel(overclockVisualTier(overclock.overclockLevel));
  const next = `OC ${overclock.overclockLevel + 1}`;
  const neonPart = neon === null ? "" : ` · ${neon}`;
  return `${formatUiNumber(overclock.currentLevelXp, 0)} / ${formatUiNumber(overclock.nextLevelXp, 0)} XP Overclock · ${next}${neonPart}`;
}

export function formatWeaponRunStats(weapon: WeaponRuntime): string {
  if (weapon.kind === "orbit") {
    return `Dégâts ${formatUiNumber(weapon.damage)} · Rotation ${formatUiNumber(weapon.rotationSpeed)} · Orbite ${formatUiNumber(weapon.orbitRadius)} px · Drones ${Math.floor(weapon.droneCount)}`;
  }
  if (weapon.kind === "chain") {
    return `Dégâts ${formatUiNumber(weapon.damage)} · Cadence ${formatUiNumber(weapon.fireRate)} · Portée ${formatUiNumber(weapon.range)} px · Chaînes ${Math.max(1, Math.floor(weapon.chainCount))} · Rebonds ${Math.floor(weapon.bounceCount)}`;
  }
  return `Dégâts ${formatUiNumber(weapon.damage)} · Cadence ${formatUiNumber(weapon.fireRate)} · Portée ${formatUiNumber(weapon.range)} px · Projectiles ${1 + Math.floor(weapon.extraProjectiles)}`;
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

export function titleChassisRows(
  chassis: Record<string, ChassisMasteryProgress>,
  weapons: Record<string, WeaponMasteryProgress> = {},
): Array<{
  id: string;
  name: string;
  weapon: string;
  stats: string;
  line: string;
  bonus: string;
  ratio: number;
}> {
  const bonuses = computeSharedBonuses(weapons, chassis);
  return CHASSIS_SELECT_ORDER.flatMap((chassisId) => {
    const def = CHASSIS[chassisId];
    const progress = chassis[chassisId];
    if (!def || !progress) {
      return [];
    }
    const weapon = WEAPONS[def.startingWeaponId];
    const effective = chassisEffectiveRunStats(chassisId, progress.level, bonuses);
    return [
      {
        id: chassisId,
        name: def.name,
        weapon: weapon?.name ?? def.startingWeaponId,
        stats: `PV ${formatUiNumber(effective.maxHp)} · Vitesse ${formatUiNumber(effective.moveSpeed)} · Dash ${formatUiNumber(effective.dashCooldownMs / 1000)} s`,
        line: formatChassisMasteryLine(progress),
        bonus: formatChassisHpBonus(progress.level),
        ratio: chassisMasteryProgressRatio(progress),
      },
    ];
  });
}

export function gameOverChassisLines(state: GameState): Array<string> {
  const def = CHASSIS[state.chassisId];
  const start = state.chassisMasteryAtRunStart[state.chassisId];
  const current = state.chassisMastery[state.chassisId];
  if (!def || !start || !current) {
    return [];
  }
  const gained = state.chassisMasteryXpGained;
  const parts = [`${def.name} · +${formatUiNumber(gained, 0)} XP maîtrise`];
  if (current.level > start.level) {
    parts.push(`Nv ${start.level} → ${current.level}`);
  }
  const milestones = unlockedMasteryMilestones(start.level, current.level);
  if (milestones.length > 0) {
    parts.push(`paliers ${milestones.map((level) => `Nv ${level}`).join(", ")}`);
  }
  return [parts.join(" · ")];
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
    const parts = [`${formatWeaponDisplayName(weapon.name, current)} · +${formatUiNumber(gained, 0)} XP maîtrise`];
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
      parts.push(`+${formatUiNumber(overclockGained, 0)} XP Overclock`);
      if (currentOc > startOc) {
        parts.push(`OC ${startOc} → ${currentOc}`);
      }
    }
    return [parts.join(" · ")];
  });
}

export function liveSharedBonuses(
  source:
    | Pick<GameState, "weaponMastery" | "chassisMastery">
    | {
        weaponMastery: Record<string, WeaponMasteryProgress>;
        chassisMastery?: Record<string, ChassisMasteryProgress>;
      },
): SharedAccountBonuses {
  return computeSharedBonuses(source.weaponMastery, source.chassisMastery ?? {});
}
