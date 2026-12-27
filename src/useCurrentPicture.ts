import { useEffect, useState } from 'react';
import { loadSavedPicture, type SavedPicture } from './galleryStorage';
import type { Picture } from './picture';

const STORAGE_KEY = 'savedPictureId';

// The gallery item that is open on the board, null for a picture that is not in the gallery yet.
export function useCurrentPicture(initialPicture: Picture) {
  const [current, setCurrent] = useState<SavedPicture | null>(null);

  useEffect(() => {
    const id = localStorage.getItem(STORAGE_KEY);
    if (!id) return;
    let isCancelled = false;
    loadSavedPicture(id).then(
      (item) => {
        if (isCancelled || !item) return;
        // Unsaved changes are detected by reference, so an equal picture must be the same object.
        const isSame = JSON.stringify(item.picture) === JSON.stringify(initialPicture);
        setCurrent((prev) => prev ?? (isSame ? { ...item, picture: initialPicture } : item));
      },
      (error) => console.error('Failed to load the saved picture', error),
    );
    return () => {
      isCancelled = true;
    };
    // Only restores the state after a page reload.
  }, []);

  function changeCurrent(next: SavedPicture | null) {
    setCurrent(next);
    if (next) localStorage.setItem(STORAGE_KEY, next.id);
    else localStorage.removeItem(STORAGE_KEY);
  }

  return [current, changeCurrent] as const;
}
