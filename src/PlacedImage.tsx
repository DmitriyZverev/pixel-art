import type { Placement } from './pixelize';
import { useObjectUrl } from './useObjectUrl';

type Props = {
  placement: Placement;
  size: number;
};

export function PlacedImage({ placement, size }: Props) {
  const { file, centerX, centerY, width, height, angle, opacity } = placement;
  const url = useObjectUrl(file);
  const toPercent = (cells: number) => `${(cells / size) * 100}%`;

  if (!url) return null;
  return (
    <img
      className="placed-image"
      src={url}
      alt=""
      draggable={false}
      style={{
        left: toPercent(centerX - width / 2),
        top: toPercent(centerY - height / 2),
        width: toPercent(width),
        height: toPercent(height),
        transform: `rotate(${angle}deg)`,
        opacity,
      }}
    />
  );
}
