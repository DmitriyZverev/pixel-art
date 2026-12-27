import { useState } from 'react';
import { MAX_SIDE, MIN_SIDE, resizePlacement, zoomPlacement, type Placement } from './pixelize';

type NumberInputProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

function NumberInput({ label, value, min, max, onChange }: NumberInputProps) {
  // Keeps what is being typed, even if it is not a valid number yet.
  const [draft, setDraft] = useState<string | null>(null);
  const isValid = (number: number) => number >= min && number <= max;
  // The value may also change from outside, by the wheel for example, which makes the draft outdated.
  const isOutdated =
    draft === null || (draft !== '' && isValid(Number(draft)) && Math.abs(Number(draft) - value) > 0.001);

  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step="any"
        value={isOutdated ? Math.round(value * 10) / 10 : draft}
        onChange={(event) => {
          setDraft(event.target.value);
          const next = event.target.valueAsNumber;
          if (isValid(next)) onChange(next);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

type Props = {
  image: HTMLImageElement;
  placement: Placement;
  size: number;
  onChange: (update: (placement: Placement) => Placement) => void;
};

export function PlacementControls({ image, placement, size, onChange }: Props) {
  const [isRatioKept, setIsRatioKept] = useState(true);
  const { width, height, angle, opacity } = placement;
  const ratio = image.naturalWidth / image.naturalHeight;

  function setWidth(value: number) {
    onChange((prev) => resizePlacement(prev, value, isRatioKept ? value / ratio : prev.height));
  }

  function setHeight(value: number) {
    onChange((prev) => resizePlacement(prev, isRatioKept ? value * ratio : prev.width, value));
  }

  function setAngle(value: number) {
    onChange((prev) => ({ ...prev, angle: value }));
  }

  return (
    <>
      <label>
        Размер
        <input
          type="range"
          min={Math.log2(MIN_SIDE)}
          max={Math.log2(MAX_SIDE)}
          step="any"
          value={Math.log2(Math.max(width, height))}
          onChange={(event) => {
            const side = 2 ** Number(event.target.value);
            onChange((prev) => zoomPlacement(prev, side / Math.max(prev.width, prev.height), size / 2, size / 2));
          }}
        />
      </label>
      <NumberInput label="Ширина" value={width} min={MIN_SIDE} max={MAX_SIDE} onChange={setWidth} />
      <NumberInput label="Высота" value={height} min={MIN_SIDE} max={MAX_SIDE} onChange={setHeight} />
      <label>
        <input
          type="checkbox"
          checked={isRatioKept}
          onChange={(event) => {
            setIsRatioKept(event.target.checked);
            if (event.target.checked) onChange((prev) => resizePlacement(prev, prev.width, prev.width / ratio));
          }}
        />
        Исходные пропорции
      </label>
      <div className="control-group">
        <label>
          Поворот
          <input
            type="range"
            min={-180}
            max={180}
            value={angle}
            onChange={(event) => setAngle(Number(event.target.value))}
          />
        </label>
        <NumberInput label="Угол, °" value={angle} min={-180} max={180} onChange={setAngle} />
      </div>
      <label>
        Непрозрачность
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={opacity}
          onChange={(event) => {
            const value = Number(event.target.value);
            onChange((prev) => ({ ...prev, opacity: value }));
          }}
        />
      </label>
    </>
  );
}
