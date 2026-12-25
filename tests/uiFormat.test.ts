import { describe, expect, it } from "vitest";
import { chassisEffectiveRunStats, computeSharedBonuses } from "../src/data";
import { createGame } from "../src/engine/simulation";
import { applyRunXp } from "../src/engine/xp";
import { formatHpHud, formatRunTimerHud, formatRunXpHud, formatScrapsHud, formatUiNumber, isLowHp } from "../src/ui/format";
import {
  formatHpRegen,
  formatNanorepairHeal,
  formatPercent,
  formatSharedBonusSummary,
  formatSharedBonuses,
  formatUnlockedMilestoneRecap,
  formatWeaponMasteryDamageBonus,
  gameOverChassisLines,
  titleChassisRows,
} from "../src/ui/masteryView";
import {
  chassisAtMasteryCap,
  refreshLiveMasteryBonuses,
  snapshotMasteryBaseline,
} from "../src/engine/mastery";

describe("formatage UI des nombres", () => {
  it("affiche l'XP de run en entiers même avec le bonus +15 %", () => {
    const gained = 3 * 1.15;
    expect(gained).not.toBe(3.45);
    const result = applyRunXp(1, 0, gained);
    expect(result.xp).toBe(gained);
    expect(formatRunXpHud(result.level, result.xp, result.xpToNext)).toBe("Niv. 1  3 / 10");
    expect(formatRunXpHud(1, 3.4499999999999997, 10)).toBe("Niv. 1  3 / 10");
  });

  it("plafonne le timer de run à 20:00 dans le HUD", () => {
    expect(formatRunTimerHud(65_000)).toBe("01:05 / 20:00");
    expect(formatRunTimerHud(1_200_000 + 2500)).toBe("20:00 / 20:00");
  });

  it("formate les PV du HUD et détecte le seuil bas sous 25 %", () => {
    expect(formatHpHud(100, 100)).toBe("100 / 100");
    expect(formatHpHud(24.2, 101.5)).toBe("25 / 102");
    expect(formatHpHud(3.4499999999999997, 10)).toBe("4 / 10");
    expect(isLowHp(24.9, 100)).toBe(true);
    expect(isLowHp(25, 100)).toBe(false);
    expect(isLowHp(30, 100)).toBe(false);
  });

  it("affiche les Scraps du HUD en entier", () => {
    expect(formatScrapsHud(0)).toBe("Scraps 0");
    expect(formatScrapsHud(12.9)).toBe("Scraps 12");
  });

  it("n'affiche jamais un flottant IEEE brut", () => {
    expect(formatUiNumber(102.00000000000001)).toBe("102");
    expect(formatUiNumber(3.4499999999999997)).toBe("3.4");
    expect(formatUiNumber(0.15 * 100)).toBe("15");
    expect(formatPercent(0.1 + 0.05)).toBe("15 %");
    expect(formatWeaponMasteryDamageBonus(15)).toBe("+7 % dégâts arme");
  });

  it("affiche sur le titre les stats effectives identiques au début de run", () => {
    const weapons = {
      pulse: { xp: 0, level: 1, overclockXp: 0 },
      teslaArc: { xp: 0, level: 20, overclockXp: 0 },
      orbitalDrones: { xp: 0, level: 10, overclockXp: 0 },
    };
    const chassis = {
      prototype: { xp: 0, level: 4 },
      volt: { xp: 0, level: 20 },
      bastion: { xp: 0, level: 10 },
    };
    const bonuses = computeSharedBonuses(weapons, chassis);
    const rows = titleChassisRows(chassis, weapons);
    const prototype = rows.find((row) => row.id === "prototype");
    const volt = rows.find((row) => row.id === "volt");
    expect(prototype).toBeDefined();
    expect(volt).toBeDefined();

    const prototypeRun = createGame({
      seed: 401,
      autoSpawn: false,
      chassisId: "prototype",
      weaponMastery: weapons,
      chassisMastery: chassis,
    });
    const voltRun = createGame({
      seed: 402,
      autoSpawn: false,
      chassisId: "volt",
      weaponMastery: weapons,
      chassisMastery: chassis,
    });

    const prototypeEffective = chassisEffectiveRunStats("prototype", 4, bonuses);
    const voltEffective = chassisEffectiveRunStats("volt", 20, bonuses);
    expect(prototypeEffective.maxHp).toBeCloseTo(101.5);
    expect(prototypeRun.player.maxHp).toBeCloseTo(prototypeEffective.maxHp);
    expect(prototypeRun.player.moveSpeed).toBeCloseTo(prototypeEffective.moveSpeed);
    expect(prototypeRun.player.dashCooldownMaxMs).toBeCloseTo(prototypeEffective.dashCooldownMs);
    expect(voltRun.player.maxHp).toBeCloseTo(voltEffective.maxHp);
    expect(voltRun.player.moveSpeed).toBeCloseTo(voltEffective.moveSpeed);
    expect(voltRun.player.dashCooldownMaxMs).toBeCloseTo(voltEffective.dashCooldownMs);

    expect(prototype?.stats).toBe(
      `PV ${formatUiNumber(prototypeRun.player.maxHp)} · Vitesse ${formatUiNumber(prototypeRun.player.moveSpeed)} · Dash ${formatUiNumber(prototypeRun.player.dashCooldownMaxMs / 1000)} s`,
    );
    expect(prototype?.stats).toContain("PV 101.5");
    expect(prototype?.bonus).toBe("+1.5 % PV max");
    expect(prototype?.slots).toBe("Slots 2");
    expect(volt?.slots).toBe("Slots 2");
    expect(volt?.stats).toBe(
      `PV ${formatUiNumber(voltRun.player.maxHp)} · Vitesse ${formatUiNumber(voltRun.player.moveSpeed)} · Dash ${formatUiNumber(voltRun.player.dashCooldownMaxMs / 1000)} s`,
    );
    expect(prototype?.stats).not.toMatch(/\d\.\d{5,}/);
    expect(volt?.stats).not.toMatch(/\d\.\d{5,}/);
  });

  it("formate la régénération et la Nanoréparation sans flottant IEEE brut", () => {
    const bonuses = computeSharedBonuses(
      {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
      {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: 0, level: 100 },
      },
    );
    expect(formatHpRegen(bonuses.hpRegenPerSec)).toBe("+1 PV/s");
    expect(formatNanorepairHeal(bonuses.nanorepairHeal)).toBe("+30 PV");
    expect(formatSharedBonuses(bonuses).join(" · ")).toContain("Régénération +1 PV/s");
    expect(formatSharedBonuses(bonuses).join(" · ")).toContain("Nanoréparation +15 PV");
    expect(formatSharedBonuses(bonuses).join(" · ")).not.toContain("Nanoréparation +30 PV");
    expect(formatHpRegen(0.2)).toBe("+0.2 PV/s");
    expect(formatHpRegen(0.1 + 0.2)).not.toMatch(/\d\.\d{5,}/);
  });

  it("n'affiche un bonus partagé de régénération ou de Nanoréparation que s'il est actif", () => {
    const empty = computeSharedBonuses(
      {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
      {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: 0, level: 1 },
      },
    );
    expect(formatSharedBonuses(empty)).toEqual([]);
    expect(formatSharedBonusSummary(empty)).toEqual(["Aucun bonus partagé actif"]);
    expect(formatNanorepairHeal(empty.nanorepairHeal)).toBe("+15 PV");

    const regenOnly = computeSharedBonuses(
      {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
      {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: 0, level: 10 },
      },
    );
    expect(formatSharedBonuses(regenOnly)).toEqual(["Régénération +0.2 PV/s"]);

    const both = computeSharedBonuses(
      {
        pulse: { xp: 0, level: 1, overclockXp: 0 },
        teslaArc: { xp: 0, level: 1, overclockXp: 0 },
        orbitalDrones: { xp: 0, level: 1, overclockXp: 0 },
      },
      {
        prototype: { xp: 0, level: 1 },
        volt: { xp: 0, level: 1 },
        bastion: { xp: 0, level: 20 },
      },
    );
    expect(formatSharedBonuses(both)).toEqual([
      "Régénération +0.2 PV/s",
      "Nanoréparation +3 PV",
    ]);
  });

  it("compacte le recap Game Over quand plus de 2 paliers sont débloqués", () => {
    expect(formatUnlockedMilestoneRecap([10])).toBe("paliers Nv 10");
    expect(formatUnlockedMilestoneRecap([10, 20])).toBe("paliers Nv 10, Nv 20");
    expect(formatUnlockedMilestoneRecap([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])).toBe(
      "10 paliers (Nv 10 → 100)",
    );
  });

  it("ne compte pas un cheat F2 comme palier gagné en run", () => {
    const game = createGame({ seed: 410, autoSpawn: false });
    const next = chassisAtMasteryCap(game.chassisMastery);
    refreshLiveMasteryBonuses(game, game.weaponMastery, next);
    snapshotMasteryBaseline(game);
    const lines = gameOverChassisLines(game);
    expect(lines[0]).toContain("Prototype");
    expect(lines[0]).not.toContain("paliers");
    expect(lines[0]).not.toContain("Nv 1 → 100");
  });
});
