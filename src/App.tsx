import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import './App.css';

const SIZE = 36;
// Distance between the centres of neighbouring pegs, not the bead diameter.
const PITCH_MM = 2.8;
const PALETTE = [
  '#000000', '#808080', '#ffffff', '#d32f2f', '#f57c00', '#fbc02d',
  '#388e3c', '#4fc3f7', '#1976d2', '#7b1fa2', '#f48fb1', '#795548',
];

type Point = { x: number; y: number };

// The point may lie outside the board: the pointer is captured while drawing.
function getCell(event: PointerEvent<HTMLDivElement>): Point {
  const board = event.currentTarget;
  const rect = board.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left - board.clientLeft) / board.clientWidth) * SIZE),
    y: Math.floor(((event.clientY - rect.top - board.clientTop) / board.clientHeight) * SIZE),
  };
}

function getLineIndexes(from: Point, to: Point): Set<number> {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
  const indexes = new Set<number>();
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from.x + ((to.x - from.x) * step) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * step) / steps);
    if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) indexes.add(y * SIZE + x);
  }
  return indexes;
}

export function App() {
  const [pixels, setPixels] = useState<(string | null)[]>(() => Array(SIZE * SIZE).fill(null));
  const [color, setColor] = useState(PALETTE[0]);
  const [isEraser, setIsEraser] = useState(false);
  const lastCell = useRef<Point | null>(null);

  // Fast movement skips cells between pointer events, so they are joined by a line.
  function paintLine(from: Point, to: Point) {
    const value = isEraser ? null : color;
    const indexes = getLineIndexes(from, to);
    setPixels((prev) => prev.map((pixel, i) => (indexes.has(i) ? value : pixel)));
  }

  function clear() {
    if (window.confirm('Очистить холст?')) {
      setPixels(Array(SIZE * SIZE).fill(null));
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const cell = getCell(event);
    lastCell.current = cell;
    paintLine(cell, cell);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const last = lastCell.current;
    if (!last || !event.isPrimary) return;
    const cell = getCell(event);
    if (cell.x === last.x && cell.y === last.y) return;
    lastCell.current = cell;
    paintLine(last, cell);
  }

  return (
    <main>
      <div className="toolbar">
        <button aria-pressed={!isEraser} onClick={() => setIsEraser(false)}>
          Карандаш
        </button>
        <button aria-pressed={isEraser} onClick={() => setIsEraser(true)}>
          Стёрка
        </button>
        <button onClick={clear}>Очистить</button>
        <button onClick={() => window.print()}>Печать</button>
        {PALETTE.map((item) => (
          <button
            key={item}
            className="swatch"
            style={{ background: item }}
            aria-label={item}
            aria-pressed={!isEraser && item === color}
            onClick={() => {
              setColor(item);
              setIsEraser(false);
            }}
          />
        ))}
      </div>

      <div
        className="board"
        style={{ gridTemplateColumns: `repeat(${SIZE}, 1fr)`, '--print-size': `${SIZE * PITCH_MM}mm` } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onLostPointerCapture={() => {
          lastCell.current = null;
        }}
      >
        {pixels.map((pixel, index) => (
          <div
            key={index}
            className="cell"
            style={{ background: pixel ?? undefined }}
          />
        ))}
      </div>
    </main>
  );
}
