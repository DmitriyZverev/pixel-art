import { PALETTE, type Color } from './palette';

// Position of an image on the board, measured in cells.
export type Placement = {
  file: Blob;
  // Identifies the file: it is a new object every time it is read from the database.
  imageId: string;
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  // Clockwise rotation around the centre, in degrees.
  angle: number;
  // From 0 to 1. Does not affect the pixelized result.
  opacity: number;
};

// Limits for the longer side of an image, in cells.
export const MIN_SIDE = 1;
export const MAX_SIDE = 288;

// Each cell takes the most common colour of SAMPLES × SAMPLES pixels.
const SAMPLES = 8;
// Oklab distance up to which a lone cell is considered noise rather than a detail.
const NOISE_DISTANCE = 0.15;

export function createPlacement(image: HTMLImageElement, file: Blob, size: number): Placement {
  const { naturalWidth, naturalHeight } = image;
  const cellsPerPixel = size / Math.max(naturalWidth, naturalHeight);
  return {
    file,
    imageId: crypto.randomUUID(),
    centerX: size / 2,
    centerY: size / 2,
    width: naturalWidth * cellsPerPixel,
    height: naturalHeight * cellsPerPixel,
    angle: 0,
    opacity: 0.75,
  };
}

// The centre stays in place. Both sides are scaled down together if the longer one is over the limit.
export function resizePlacement(placement: Placement, width: number, height: number): Placement {
  const factor = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { ...placement, width: width * factor, height: height * factor };
}

// The anchor is the point of the board that stays in place.
export function zoomPlacement(placement: Placement, factor: number, anchorX: number, anchorY: number): Placement {
  const { centerX, centerY, width, height } = placement;
  const side = Math.max(width, height);
  const limited = Math.min(MAX_SIDE, Math.max(MIN_SIDE, side * factor)) / side;
  return {
    ...placement,
    width: width * limited,
    height: height * limited,
    centerX: anchorX + (centerX - anchorX) * limited,
    centerY: anchorY + (centerY - anchorY) * limited,
  };
}

type Lab = [number, number, number];

// Distances in Oklab match perceived colour differences better than in RGB.
function toOklab(color: Color): Lab {
  const [r, g, b] = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function getDistance(a: Lab, b: Lab): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

const COLORS = PALETTE.flatMap((group) => group.colors);
const COLORS_LAB = COLORS.map(toOklab);

// Below, colours are indexes in COLORS, null is an empty cell.
type Cells = (number | null)[][];

function getNearestColor(color: Color): number {
  const lab = toOklab(color);
  const distances = COLORS_LAB.map((item) => getDistance(lab, item));
  return distances.indexOf(Math.min(...distances));
}

// Repaints lone cells to the closest neighbouring colour, unless they stand out like an eye on a face.
function removeNoise(cells: Cells): Cells {
  return cells.map((row, y) =>
    row.map((cell, x) => {
      if (cell === null) return null;
      const neighbours = [-1, 0, 1]
        .flatMap((dy) => [-1, 0, 1].map((dx) => (dx || dy ? cells[y + dy]?.[x + dx] : null)))
        .filter((item) => item != null);
      if (!neighbours.length || neighbours.includes(cell)) return cell;
      const distances = neighbours.map((item) => getDistance(COLORS_LAB[cell], COLORS_LAB[item]));
      const minDistance = Math.min(...distances);
      return minDistance <= NOISE_DISTANCE ? neighbours[distances.indexOf(minDistance)] : cell;
    }),
  );
}

// Returns rows of palette colours, null for cells that are mostly transparent or outside the image.
export function pixelize(image: HTMLImageElement, placement: Placement, size: number): (Color | null)[][] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * SAMPLES;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D is not available');
  const { centerX, centerY, width, height, angle } = placement;
  context.imageSmoothingQuality = 'high';
  context.scale(SAMPLES, SAMPLES);
  context.translate(centerX, centerY);
  context.rotate((angle * Math.PI) / 180);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  const cache = new Map<number, number>();

  // The most common colour, unlike the average, does not blend both sides of an edge.
  function getCellColor(cellX: number, cellY: number): number | null {
    const weights = new Map<number, number>();
    let total = 0;
    for (let y = cellY * SAMPLES; y < (cellY + 1) * SAMPLES; y++) {
      for (let x = cellX * SAMPLES; x < (cellX + 1) * SAMPLES; x++) {
        const i = (y * canvas.width + x) * 4;
        const [red, green, blue, alpha] = data.subarray(i, i + 4);
        if (!alpha) continue;
        const key = (red << 16) | (green << 8) | blue;
        const color = cache.get(key) ?? getNearestColor([red, green, blue]);
        cache.set(key, color);
        weights.set(color, (weights.get(color) ?? 0) + alpha);
        total += alpha;
      }
    }
    if (total < (SAMPLES * SAMPLES * 255) / 2) return null;
    return [...weights].reduce((best, item) => (item[1] > best[1] ? item : best))[0];
  }

  const cells = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => getCellColor(x, y)));
  return removeNoise(cells).map((row) => row.map((cell) => (cell === null ? null : COLORS[cell])));
}
