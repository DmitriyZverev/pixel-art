import { getBrushIndexes, type Brush, type Point } from './brush';
import { SIZE } from './picture';

type Props = {
  origin: Point;
  brush: Brush;
};

export function BrushOutline({ origin, brush }: Props) {
  const indexes = getBrushIndexes(origin, brush);
  const has = (x: number, y: number) => x >= 0 && x < SIZE && indexes.has(y * SIZE + x);
  const path = [...indexes]
    .map((index) => {
      const x = index % SIZE;
      const y = Math.floor(index / SIZE);
      return [
        has(x, y - 1) ? '' : `M${x} ${y}h1`,
        has(x, y + 1) ? '' : `M${x} ${y + 1}h1`,
        has(x - 1, y) ? '' : `M${x} ${y}v1`,
        has(x + 1, y) ? '' : `M${x + 1} ${y}v1`,
      ].join('');
    })
    .join('');

  return (
    <svg className="brush-outline" viewBox={`0 0 ${SIZE} ${SIZE}`}>
      {/* The white line keeps the outline visible on blue cells. */}
      <path d={path} stroke="#fff" strokeWidth={5} />
      <path d={path} stroke="var(--accent)" strokeWidth={3} />
    </svg>
  );
}
