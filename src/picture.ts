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
