import { MAX_ENEMY_RADIUS } from "../data";
import type { WeaponRuntime } from "./types";

export const PULSE_LIFE_PAD_PX = 8;

/** Durée de vie pour parcourir la portée, en tenant compte du rayon ennemi. */
export function pulseTravelLifeSeconds(
  range: number,
  speed: number,
  spawnOffset: number,
  enemyRadius: number,
  projectileRadius: number,
): number {
  const travel =
    Math.max(0, range - spawnOffset) + enemyRadius + projectileRadius + PULSE_LIFE_PAD_PX;
  return travel / Math.max(1, speed);
}

/** Aligne la durée de vie du projectile sur la portée actuelle. */
export function syncProjectileLifetime(weapon: WeaponRuntime): void {
  if (weapon.kind !== "projectile" || weapon.projectileSpeed <= 0) {
    return;
  }
  const needed = pulseTravelLifeSeconds(
    weapon.range,
    weapon.projectileSpeed,
    0,
    MAX_ENEMY_RADIUS,
    weapon.projectileRadius,
  );
  weapon.projectileLifetime = Math.max(weapon.projectileLifetime, needed);
}
