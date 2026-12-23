import { xpRequiredForLevel } from "../data/xpTable";

export interface XpApplyResult {
  level: number;
  xp: number;
  xpToNext: number;
  levelsGained: number;
}

export function applyRunXp(level: number, xp: number, gained: number): XpApplyResult {
  let nextLevel = Math.max(1, Math.floor(level));
  let nextXp = Math.max(0, xp) + Math.max(0, gained);
  let levelsGained = 0;
  let xpToNext = xpRequiredForLevel(nextLevel);

  while (nextXp >= xpToNext) {
    nextXp -= xpToNext;
    nextLevel += 1;
    levelsGained += 1;
    xpToNext = xpRequiredForLevel(nextLevel);
  }

  return { level: nextLevel, xp: nextXp, xpToNext, levelsGained };
}
