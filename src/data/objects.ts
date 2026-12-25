export interface RunObjectDef {
  id: string;
  name: string;
  /** Bonus brut de dégâts par niveau / stack en run. */
  damageBonus: number;
}

export const CAPACITOR_OBJECT_ID = "capacitor";

export const OBJECTS: Record<string, RunObjectDef> = {
  capacitor: {
    id: CAPACITOR_OBJECT_ID,
    name: "Condensateur",
    damageBonus: 2,
  },
};

export const CHEST_REWARD_OBJECT_ID = CAPACITOR_OBJECT_ID;

export function runObjectDamageBonus(runObjects: Record<string, number>): number {
  let bonus = 0;
  for (const [objectId, level] of Object.entries(runObjects)) {
    const def = OBJECTS[objectId];
    if (!def) {
      continue;
    }
    bonus += def.damageBonus * Math.max(0, Math.floor(level));
  }
  return bonus;
}

export function formatObjectPickupToast(def: RunObjectDef): string {
  return `${def.name} (+${def.damageBonus} dégâts)`;
}

export function formatRunObjectLine(def: RunObjectDef, level: number): string {
  const stacks = Math.max(0, Math.floor(level));
  const total = def.damageBonus * stacks;
  return `${def.name} Nv ${stacks} (+${total} dégâts)`;
}
