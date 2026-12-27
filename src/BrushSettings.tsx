import { MAX_BRUSH_SIZE, type Brush, type BrushShape } from './brush';
import { Icon } from './Icon';
import type { IconName } from './icons';

const SHAPES: { shape: BrushShape; name: string; icon: IconName }[] = [
  { shape: 'circle', name: 'Круг', icon: 'circle' },
  { shape: 'square', name: 'Квадрат', icon: 'square' },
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
        {SHAPES.map(({ shape, name, icon }) => (
          <button key={shape} aria-pressed={shape === brush.shape} onClick={() => onChange({ ...brush, shape })}>
            <Icon name={icon} />
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
