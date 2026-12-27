import { useEffect, useRef, type PointerEvent } from 'react';
import { PlacedImage } from './PlacedImage';
import { zoomPlacement, type Placement } from './pixelize';

type Props = {
  placement: Placement;
  size: number;
  onChange: (update: (placement: Placement) => Placement) => void;
};

export function ImageOverlay({ placement, size, onChange }: Props) {
  const overlay = useRef<HTMLDivElement>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const element = overlay.current;
    if (!element) return;
    function handleWheel(event: WheelEvent) {
      event.preventDefault();
      const rect = element!.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * size;
      const y = ((event.clientY - rect.top) / rect.height) * size;
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      onChange((prev) => zoomPlacement(prev, factor, x, y));
    }
    // React adds wheel listeners as passive, so they cannot stop the page from scrolling.
    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, [onChange, size]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    lastPoint.current = { x: event.clientX, y: event.clientY };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const last = lastPoint.current;
    if (!last || !event.isPrimary) return;
    const cellsPerPixel = size / event.currentTarget.getBoundingClientRect().width;
    const dx = (event.clientX - last.x) * cellsPerPixel;
    const dy = (event.clientY - last.y) * cellsPerPixel;
    lastPoint.current = { x: event.clientX, y: event.clientY };
    onChange((prev) => ({ ...prev, centerX: prev.centerX + dx, centerY: prev.centerY + dy }));
  }

  return (
    <div
      ref={overlay}
      className="image-overlay"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onLostPointerCapture={() => {
        lastPoint.current = null;
      }}
    >
      <PlacedImage src={placement.image.src} placement={placement} size={size} />
    </div>
  );
}
