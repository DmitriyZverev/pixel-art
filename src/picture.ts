import type { Color } from './palette';

export const SIZE = 36;

// null is an empty cell, as opposed to a white bead.
export type Canvas = (Color | null)[][];

export type Picture = {
  canvas: Canvas;
};

export function createPicture(): Picture {
  return { canvas: Array.from({ length: SIZE }, () => Array<Color | null>(SIZE).fill(null)) };
}

function isColor(value: unknown): value is Color {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255)
  );
}

export function isPicture(value: unknown): value is Picture {
  const canvas = (value as Picture | null)?.canvas;
  return (
    Array.isArray(canvas) &&
    canvas.length === SIZE &&
    canvas.every((row) => Array.isArray(row) && row.length === SIZE && row.every((cell) => cell === null || isColor(cell)))
  );
}

export function toCss(color: Color): string {
  return `rgb(${color.join(', ')})`;
}

export function isEmptyPicture({ canvas }: Picture): boolean {
  return canvas.flat().every((cell) => cell === null);
}

export function isSameCell(a: Color | null, b: Color | null): boolean {
  return a === b || (a !== null && b !== null && a.every((channel, i) => channel === b[i]));
}

// Returns the same picture if nothing changes, so that the change can be detected by reference.
export function paintCells(picture: Picture, indexes: Set<number>, value: Color | null): Picture {
  const cells = picture.canvas.flat();
  if ([...indexes].every((index) => isSameCell(cells[index], value))) return picture;
  return {
    ...picture,
    canvas: picture.canvas.map((row, y) => row.map((cell, x) => (indexes.has(y * SIZE + x) ? value : cell))),
  };
}

// Empty cells of the layer leave the picture as it is.
export function mergeCanvas(picture: Picture, layer: Canvas): Picture {
  if (layer.flat().every((cell) => cell === null)) return picture;
  return { ...picture, canvas: picture.canvas.map((row, y) => row.map((cell, x) => layer[y][x] ?? cell)) };
}
