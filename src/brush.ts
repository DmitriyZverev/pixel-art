import { SIZE } from './picture';

// The largest brush covers the whole board.
export const MAX_BRUSH_SIZE = SIZE;

export type BrushShape = 'circle' | 'square';

export type Brush = {
  // Width and height in cells, from 1 to MAX_BRUSH_SIZE.
  size: number;
  shape: BrushShape;
};

export type Point = { x: number; y: number };

// The top left cell of the brush whose centre is as close to the point as the grid allows.
// The point is in cells but not rounded: the centre of an even brush is a corner of a cell.
export function getBrushOrigin({ x, y }: Point, { size }: Brush): Point {
  return { x: Math.round(x - size / 2), y: Math.round(y - size / 2) };
}

function isInShape(x: number, y: number, { size, shape }: Brush): boolean {
  if (shape === 'square') return true;
  const dx = x + 0.5 - size / 2;
  const dy = y + 0.5 - size / 2;
  // By the general rule a circle of 3 cells would be a full square.
  const radiusSquared = size === 3 ? 1 : size ** 2 / 4;
  return dx ** 2 + dy ** 2 <= radiusSquared;
}

// Indexes of the board cells covered by the brush, its parts outside the board are cut off.
export function getBrushIndexes(origin: Point, brush: Brush): Set<number> {
  const indexes = new Set<number>();
  for (let y = 0; y < brush.size; y++) {
    for (let x = 0; x < brush.size; x++) {
      const boardX = origin.x + x;
      const boardY = origin.y + y;
      const isOnBoard = boardX >= 0 && boardX < SIZE && boardY >= 0 && boardY < SIZE;
      if (isOnBoard && isInShape(x, y, brush)) indexes.add(boardY * SIZE + boardX);
    }
  }
  return indexes;
}

export function getLineIndexes(from: Point, to: Point, brush: Brush): Set<number> {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
  const indexes = new Set<number>();
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from.x + ((to.x - from.x) * step) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * step) / steps);
    for (const index of getBrushIndexes({ x, y }, brush)) indexes.add(index);
  }
  return indexes;
}
