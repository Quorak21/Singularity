export function orbitDroneAngle(baseAngle: number, index: number, count: number): number {
  const total = Math.max(1, count);
  return baseAngle + (index / total) * Math.PI * 2;
}

export function orbitDronePosition(
  playerX: number,
  playerY: number,
  orbitRadius: number,
  baseAngle: number,
  index: number,
  count: number,
): { x: number; y: number } {
  const angle = orbitDroneAngle(baseAngle, index, count);
  return {
    x: playerX + Math.cos(angle) * orbitRadius,
    y: playerY + Math.sin(angle) * orbitRadius,
  };
}
