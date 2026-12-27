import { useEffect, useState } from 'react';
import { deleteBackground, loadBackground, saveBackground } from './backgroundStorage';
import type { Placement } from './pixelize';

export function useBackground() {
  const [background, setBackground] = useState<Placement | null>(null);

  useEffect(() => {
    let isCancelled = false;
    loadBackground().then(
      (loaded) => {
        // A background set while the stored one was loading is newer.
        if (!isCancelled) setBackground((prev) => prev ?? loaded);
      },
      (error) => console.error('Failed to load the background', error),
    );
    return () => {
      isCancelled = true;
    };
  }, []);

  function changeBackground(next: Placement | null) {
    if (background && background.image !== next?.image) URL.revokeObjectURL(background.image.src);
    setBackground(next);
    (next ? saveBackground(next) : deleteBackground()).catch((error) =>
      console.error('Failed to save the background', error),
    );
  }

  return [background, changeBackground] as const;
}
