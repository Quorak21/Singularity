import {
  BASTION_NANOREPAIR_PER_EVEN,
  BASTION_REGEN_PER_ODD,
  CHASSIS,
  CHASSIS_MASTERY_MAX_LEVEL,
  CHASSIS_SELECT_ORDER,
  DRONES_MOVE_SPEED_PER_ODD,
  DRONES_PICKUP_PER_EVEN,
  MASTERY_MILESTONE_STEP,
  PROTOTYPE_DASH_PER_EVEN,
  PROTOTYPE_HP_PER_ODD,
  PULSE_DAMAGE_PER_ODD,
  PULSE_RANGE_PER_EVEN,
  TESLA_RUN_XP_PER_EVEN,
  TESLA_SPEED_PER_ODD,
  VOLT_DR_PER_ODD,
  VOLT_MOVE_PER_EVEN,
  WEAPONS,
  WEAPON_MASTERY_MAX_LEVEL,
  WEAPON_SELECT_ORDER,
  chassisEffectiveRunStats,
  chassisMasteryHpBonus,
  computeSharedBonuses,
  getExoskeletonSlotCap,
  createDefaultChassisMastery,
  deriveOverclockProgress,
  masteryXpRequiredForLevel,
  nanorepairHealAmount,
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
  if (bonuses.hpRegenPerSec > 0) {
    lines.push(`Régénération +${formatUiNumber(bonuses.hpRegenPerSec)} PV/s`);
  }
  if (bonuses.nanorepairHeal > 0) {
    lines.push(`Nanoréparation +${formatUiNumber(bonuses.nanorepairHeal)} PV`);
  }
  return lines;
}

export function formatSharedBonusSummary(bonuses: SharedAccountBonuses): Array<string> {
  const lines = formatSharedBonuses(bonuses);
  return lines.length > 0 ? lines : ["Aucun bonus partagé actif"];
}

export function formatHpRegen(hpRegenPerSec: number): string {
  return `+${formatUiNumber(hpRegenPerSec)} PV/s`;
}

export function formatSlotCap(level: number): string {
  return `Slots ${getExoskeletonSlotCap(level)}`;
}

export function formatNanorepairHeal(sharedBonus: number): string {
  return `+${formatUiNumber(nanorepairHealAmount(sharedBonus))} PV`;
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

export interface MilestoneBreakdownRow {
  level: number;
  label: string;
  unlocked: boolean;
}

function milestoneLevels(): Array<number> {
  const levels: Array<number> = [];
  for (let level = MASTERY_MILESTONE_STEP; level <= WEAPON_MASTERY_MAX_LEVEL; level += MASTERY_MILESTONE_STEP) {
    levels.push(level);
  }
  return levels;
}

function weaponMilestoneLabel(weaponId: string, milestone: number): string {
  const odd = (milestone / MASTERY_MILESTONE_STEP) % 2 === 1;
  if (weaponId === "pulse") {
    return odd
      ? `Dégâts +${formatPercent(PULSE_DAMAGE_PER_ODD)}`
      : `Portée +${formatPercent(PULSE_RANGE_PER_EVEN)}`;
  }
  if (weaponId === "teslaArc") {
    return odd
      ? `Cadence +${formatPercent(TESLA_SPEED_PER_ODD)}`
      : `XP de run +${formatPercent(TESLA_RUN_XP_PER_EVEN)}`;
  }
  if (weaponId === "orbitalDrones") {
    return odd
      ? `Vitesse +${formatPercent(DRONES_MOVE_SPEED_PER_ODD)}`
      : `Ramassage +${formatUiNumber(DRONES_PICKUP_PER_EVEN)} px`;
  }
  return `Palier Nv ${milestone}`;
}

function chassisMilestoneLabel(chassisId: string, milestone: number): string {
  const odd = (milestone / MASTERY_MILESTONE_STEP) % 2 === 1;
  if (chassisId === "prototype") {
    return odd
      ? `PV max +${formatUiNumber(PROTOTYPE_HP_PER_ODD)}`
      : `Dash -${formatPercent(PROTOTYPE_DASH_PER_EVEN)}`;
  }
  if (chassisId === "volt") {
    return odd
      ? `Réduction +${formatPercent(VOLT_DR_PER_ODD)}`
      : `Vitesse +${formatPercent(VOLT_MOVE_PER_EVEN)}`;
  }
  if (chassisId === "bastion") {
    return odd
      ? `Régénération +${formatUiNumber(BASTION_REGEN_PER_ODD)} PV/s`
      : `Nanoréparation +${formatUiNumber(BASTION_NANOREPAIR_PER_EVEN)} PV`;
  }
  return `Palier Nv ${milestone}`;
}

export function masteryMilestoneBreakdown(
  level: number,
  labelOf: (milestone: number) => string,
): Array<MilestoneBreakdownRow> {
  const safeLevel = Math.max(1, Math.floor(level));
  return milestoneLevels().map((milestone) => ({
    level: milestone,
    label: labelOf(milestone),
    unlocked: safeLevel >= milestone,
  }));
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
  slots: string;
  levelBadge: string;
  ratio: number;
}> {
  const bonuses = computeSharedBonuses(weapons, chassis);
  return CHASSIS_SELECT_ORDER.flatMap((chassisId) => {
    const def = CHASSIS[chassisId];
    if (!def) {
      return [];
    }
    const progress = chassis[chassisId] ?? createDefaultChassisMastery();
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
        slots: formatSlotCap(progress.level),
        levelBadge: `Nv ${progress.level}`,
        ratio: chassisMasteryProgressRatio(progress),
      },
    ];
  });
}

export function metaWeaponRows(
  weapons: Record<string, WeaponMasteryProgress>,
): Array<{
  id: string;
  name: string;
  line: string;
  bonus: string;
  overclockBonus: string | null;
  overclockLine: string | null;
  neon: string | null;
  ratio: number;
  overclock: boolean;
  milestones: Array<MilestoneBreakdownRow>;
}> {
  return titleMasteryRows(weapons).map((row) => {
    const progress = weapons[row.id];
    const overclockLevel = progress ? weaponOverclockLevel(progress) : 0;
    return {
      ...row,
      neon: overclockLevel >= 10 ? overclockNeonLabel(overclockVisualTier(overclockLevel)) : null,
      milestones: masteryMilestoneBreakdown(progress?.level ?? 1, (milestone) =>
        weaponMilestoneLabel(row.id, milestone),
      ),
    };
  });
}

export function metaChassisRows(
  chassis: Record<string, ChassisMasteryProgress>,
  weapons: Record<string, WeaponMasteryProgress> = {},
): Array<{
  id: string;
  name: string;
  weapon: string;
  stats: string;
  line: string;
  bonus: string;
  slots: string;
  levelBadge: string;
  ratio: number;
  milestones: Array<MilestoneBreakdownRow>;
}> {
  return titleChassisRows(chassis, weapons).map((row) => {
    const progress = chassis[row.id] ?? createDefaultChassisMastery();
    return {
      ...row,
      milestones: masteryMilestoneBreakdown(progress.level, (milestone) =>
        chassisMilestoneLabel(row.id, milestone),
      ),
    };
  });
}


export function formatUnlockedMilestoneRecap(milestones: Array<number>): string | null {
  if (milestones.length === 0) {
    return null;
  }
  if (milestones.length <= 2) {
    return `paliers ${milestones.map((level) => `Nv ${level}`).join(", ")}`;
  }
  const first = milestones.at(0);
  const last = milestones.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  return `${milestones.length} paliers (Nv ${first} → ${last})`;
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
  const milestoneRecap = formatUnlockedMilestoneRecap(
    unlockedMasteryMilestones(start.level, current.level),
  );
  if (milestoneRecap) {
    parts.push(milestoneRecap);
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
    const milestoneRecap = formatUnlockedMilestoneRecap(
      unlockedMasteryMilestones(start.level, current.level),
    );
    if (milestoneRecap) {
      parts.push(milestoneRecap);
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
