import type { StoredBackground } from './backgroundStorage';

type Props = {
  src: string;
  placement: StoredBackground;
  size: number;
};

export function PlacedImage({ src, placement, size }: Props) {
  const { centerX, centerY, width, height, angle, opacity } = placement;
  const toPercent = (cells: number) => `${(cells / size) * 100}%`;

  return (
    <img
      className="placed-image"
      src={src}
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
