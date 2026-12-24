import type { EnemyState } from "./types";

const CELL_SIZE = 64;

function cellKey(cx: number, cy: number): string {
  return `${cx}:${cy}`;
}

export class EnemySpatialHash {
  private readonly cells = new Map<string, Array<EnemyState>>();
  private readonly queryBuf: Array<EnemyState> = [];

  rebuild(enemies: ReadonlyArray<EnemyState>): void {
    this.cells.clear();
    for (const enemy of enemies) {
      if (enemy.hp <= 0) {
        continue;
      }
      const cx = Math.floor(enemy.x / CELL_SIZE);
      const cy = Math.floor(enemy.y / CELL_SIZE);
      const key = cellKey(cx, cy);
      const bucket = this.cells.get(key);
      if (bucket) {
        bucket.push(enemy);
      } else {
        this.cells.set(key, [enemy]);
      }
    }
  }

  query(x: number, y: number, radius: number): Array<EnemyState> {
    this.queryBuf.length = 0;
    const minCX = Math.floor((x - radius) / CELL_SIZE);
    const maxCX = Math.floor((x + radius) / CELL_SIZE);
    const minCY = Math.floor((y - radius) / CELL_SIZE);
    const maxCY = Math.floor((y + radius) / CELL_SIZE);
    for (let cx = minCX; cx <= maxCX; cx += 1) {
      for (let cy = minCY; cy <= maxCY; cy += 1) {
        const bucket = this.cells.get(cellKey(cx, cy));
        if (!bucket) {
          continue;
        }
        for (const enemy of bucket) {
          this.queryBuf.push(enemy);
        }
      }
    }
    return this.queryBuf;
  }
}

export const enemyHash = new EnemySpatialHash();
