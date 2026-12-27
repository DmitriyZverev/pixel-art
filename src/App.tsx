import { useCallback, useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent } from 'react';
import { ImageOverlay } from './ImageOverlay';
import { loadImage } from './loadImage';
import { DEFAULT_COLOR, PALETTE, type Color } from './palette';
import { createPlacement, pixelize, type Placement } from './pixelize';
import { PlacedImage } from './PlacedImage';
import { PlacementControls } from './PlacementControls';
import { useBackground } from './useBackground';
import './App.css';

const SIZE = 36;
// Distance between the centres of neighbouring pegs, not the bead diameter.
const PITCH_MM = 2.8;
const STORAGE_KEY = 'picture';
const MAX_UNDO_STEPS = 10;

// null is an empty cell, as opposed to a white bead.
type Canvas = (Color | null)[][];

type Picture = {
    canvas: Canvas;
};

type Editor = {
  picture: Picture;
  // Pictures to go back to, the most recent one last.
  history: Picture[];
  // The picture before the current stroke, so that a whole stroke is one step.
  strokeStart: Picture | null;
};

type Point = { x: number; y: number };

function createPicture(): Picture {
  return { canvas: Array.from({ length: SIZE }, () => Array<Color | null>(SIZE).fill(null)) };
}

function isColor(value: unknown): value is Color {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((channel) => Number.isInteger(channel) && channel >= 0 && channel <= 255)
  );
}

function isPicture(value: unknown): value is Picture {
  const canvas = (value as Picture | null)?.canvas;
  return (
    Array.isArray(canvas) &&
    canvas.length === SIZE &&
    canvas.every((row) => Array.isArray(row) && row.length === SIZE && row.every((cell) => cell === null || isColor(cell)))
  );
}

function loadPicture(): Picture {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (isPicture(value)) return value;
  } catch (error) {
    console.error('Failed to load the picture', error);
  }
  return createPicture();
}

function savePicture(picture: Picture) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(picture));
  } catch (error) {
    console.error('Failed to save the picture', error);
  }
}

function toCss(color: Color): string {
  return `rgb(${color.join(', ')})`;
}

// The point may lie outside the board: the pointer is captured while drawing.
function getCell(event: PointerEvent<HTMLDivElement>): Point {
  const board = event.currentTarget;
  const rect = board.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left - board.clientLeft) / board.clientWidth) * SIZE),
    y: Math.floor(((event.clientY - rect.top - board.clientTop) / board.clientHeight) * SIZE),
  };
}

function isOnBoard({ x, y }: Point): boolean {
  return x >= 0 && x < SIZE && y >= 0 && y < SIZE;
}

function getLineIndexes(from: Point, to: Point): Set<number> {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
  const indexes = new Set<number>();
  for (let step = 0; step <= steps; step++) {
    const x = Math.round(from.x + ((to.x - from.x) * step) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * step) / steps);
    if (isOnBoard({ x, y })) indexes.add(y * SIZE + x);
  }
  return indexes;
}

function isSameCell(a: Color | null, b: Color | null): boolean {
  return a === b || (a !== null && b !== null && a.every((channel, i) => channel === b[i]));
}

// Returns the same picture if nothing changes, so that such strokes add no undo step.
function paintCells(picture: Picture, indexes: Set<number>, value: Color | null): Picture {
  const cells = picture.canvas.flat();
  if ([...indexes].every((index) => isSameCell(cells[index], value))) return picture;
  return {
    ...picture,
    canvas: picture.canvas.map((row, y) => row.map((cell, x) => (indexes.has(y * SIZE + x) ? value : cell))),
  };
}

// Empty cells of the layer leave the picture as it is.
function mergeCanvas(picture: Picture, layer: Canvas): Picture {
  return { ...picture, canvas: picture.canvas.map((row, y) => row.map((cell, x) => layer[y][x] ?? cell)) };
}

function addStep(history: Picture[], picture: Picture): Picture[] {
  return [...history, picture].slice(-MAX_UNDO_STEPS);
}

export function App() {
  const [{ picture, history }, setEditor] = useState<Editor>(() => ({
    picture: loadPicture(),
    history: [],
    strokeStart: null,
  }));
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [isEraser, setIsEraser] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  // Not null while an uploaded image is being positioned on the board.
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [background, changeBackground] = useBackground();
  const fileInput = useRef<HTMLInputElement>(null);
  const lastCell = useRef<Point | null>(null);

  useEffect(() => savePicture(picture), [picture]);

  // Fast movement skips cells between pointer events, so they are joined by a line.
  function paintLine(from: Point, to: Point) {
    const value = isEraser ? null : color;
    const indexes = getLineIndexes(from, to);
    setEditor((prev) => ({ ...prev, picture: paintCells(prev.picture, indexes, value) }));
  }

  function clear() {
    if (window.confirm('Очистить холст?')) {
      setEditor((prev) => {
        if (prev.picture.canvas.flat().every((cell) => cell === null)) return prev;
        return { ...prev, picture: createPicture(), history: addStep(prev.history, prev.picture) };
      });
    }
  }

  function undo() {
    setEditor((prev) => {
      const picture = prev.history.at(-1);
      return picture ? { ...prev, picture, history: prev.history.slice(0, -1) } : prev;
    });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Otherwise choosing the same file again would not fire the event.
    event.target.value = '';
    if (!file) return;
    try {
      const image = await loadImage(file);
      setPlacement(createPlacement(image, file, SIZE));
    } catch (error) {
      console.error('Failed to open the image', error);
      window.alert('Не удалось открыть картинку');
    }
  }

  const updatePlacement = useCallback((update: (placement: Placement) => Placement) => {
    setPlacement((prev) => prev && update(prev));
  }, []);

  function closePlacement() {
    if (placement && placement.image !== background?.image) URL.revokeObjectURL(placement.image.src);
    setPlacement(null);
  }

  function applyPlacement() {
    if (!placement) return;
    const layer = pixelize(placement, SIZE);
    if (layer.flat().some((cell) => cell !== null)) {
      setEditor((prev) => ({
        ...prev,
        picture: mergeCanvas(prev.picture, layer),
        history: addStep(prev.history, prev.picture),
      }));
    }
    closePlacement();
  }

  function applyBackground() {
    // The background takes over the image, so its URL must stay valid.
    changeBackground(placement);
    setPlacement(null);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const cell = getCell(event);
    lastCell.current = cell;
    setEditor((prev) => ({ ...prev, strokeStart: prev.picture }));
    paintLine(cell, cell);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const cell = getCell(event);
    // CSS :hover does not work on cells while the board captures the pointer.
    setHoveredIndex(isOnBoard(cell) ? cell.y * SIZE + cell.x : null);
    const last = lastCell.current;
    if (!last) return;
    if (cell.x === last.x && cell.y === last.y) return;
    lastCell.current = cell;
    paintLine(last, cell);
  }

  function handleStrokeEnd() {
    lastCell.current = null;
    setEditor(({ picture, history, strokeStart }) => ({
      picture,
      history: strokeStart && strokeStart !== picture ? addStep(history, strokeStart) : history,
      strokeStart: null,
    }));
  }

  return (
    <main>
      <aside className="tools">
        <button aria-pressed={!isEraser} onClick={() => setIsEraser(false)}>
          Карандаш
        </button>
        <button aria-pressed={isEraser} onClick={() => setIsEraser(true)}>
          Стёрка
        </button>
      </aside>

      <div className="workspace">
        <div className="toolbar">
          {placement ? (
            <>
              <PlacementControls placement={placement} size={SIZE} onChange={updatePlacement} />
              <button onClick={applyPlacement}>Пикселизировать</button>
              <button onClick={applyBackground}>Сохранить как фон</button>
              <button onClick={closePlacement}>Отмена</button>
            </>
          ) : (
            <>
              <button disabled={history.length === 0} onClick={undo}>
                Назад
              </button>
              <button onClick={clear}>Очистить</button>
              <button onClick={() => window.print()}>Печать</button>
              <button onClick={() => fileInput.current?.click()}>Загрузить картинку</button>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleFileChange} />
              {background && (
                <>
                  <button onClick={() => setPlacement(background)}>Изменить фон</button>
                  <button onClick={() => changeBackground(null)}>Убрать фон</button>
                </>
              )}
            </>
          )}
        </div>

        <div className="board-area">
          {background && background.image !== placement?.image && (
            <div className="image-background">
              <PlacedImage placement={background} size={SIZE} />
            </div>
          )}
          <div
            className="board"
            style={{ gridTemplateColumns: `repeat(${SIZE}, 1fr)`, '--print-size': `${SIZE * PITCH_MM}mm` } as CSSProperties}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoveredIndex(null)}
            onLostPointerCapture={handleStrokeEnd}
          >
            {picture.canvas.flat().map((cell, index) => (
              <div
                key={index}
                className={index === hoveredIndex ? 'cell hovered' : 'cell'}
                style={{ background: cell ? toCss(cell) : undefined }}
              />
            ))}
          </div>
          {placement && <ImageOverlay placement={placement} size={SIZE} onChange={updatePlacement} />}
        </div>
      </div>

      <aside className="palette">
        {PALETTE.map((group) => (
          <div key={group.name} className="shades" role="group" aria-label={group.name}>
            {group.colors.map((item, index) => (
              <button
                key={toCss(item)}
                className="swatch"
                style={{ background: toCss(item) }}
                aria-label={`${group.name} ${index + 1}`}
                aria-pressed={!isEraser && isSameCell(item, color)}
                onClick={() => {
                  setColor(item);
                  setIsEraser(false);
                }}
              />
            ))}
          </div>
        ))}
      </aside>
    </main>
  );
}
