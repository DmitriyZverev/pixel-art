import { MAX_BRUSH_SIZE, type Brush, type BrushShape } from './brush';

const SHAPES: { shape: BrushShape; name: string }[] = [
  { shape: 'circle', name: 'Круг' },
  { shape: 'square', name: 'Квадрат' },
];

type Props = {
  brush: Brush;
  onChange: (brush: Brush) => void;
};

export function BrushSettings({ brush, onChange }: Props) {
  return (
    <>
      <label className="brush-size">
        Размер: {brush.size}
        <input
          type="range"
          min={1}
          max={MAX_BRUSH_SIZE}
          value={brush.size}
          onChange={(event) => onChange({ ...brush, size: Number(event.target.value) })}
        />
      </label>
      <div className="brush-shapes" role="group" aria-label="Форма">
        {SHAPES.map(({ shape, name }) => (
          <button key={shape} aria-pressed={shape === brush.shape} onClick={() => onChange({ ...brush, shape })}>
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
