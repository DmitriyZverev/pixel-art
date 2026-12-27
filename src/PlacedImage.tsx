import type { Placement } from './pixelize';

type Props = {
  placement: Placement;
  size: number;
};

export function PlacedImage({ placement, size }: Props) {
  const { image, centerX, centerY, width, height, angle, opacity } = placement;
  const toPercent = (cells: number) => `${(cells / size) * 100}%`;

  return (
    <img
      className="placed-image"
      src={image.src}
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
