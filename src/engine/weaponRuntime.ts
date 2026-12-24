import type { WeaponRuntime } from "./types";

/** Aligne la durée de vie du projectile sur la portée actuelle. */
export function syncProjectileLifetime(weapon: WeaponRuntime): void {
  if (weapon.kind !== "projectile" || weapon.projectileSpeed <= 0) {
    return;
  }
  const needed = (weapon.range + 32) / weapon.projectileSpeed;
  weapon.projectileLifetime = Math.max(weapon.projectileLifetime, needed);
}
