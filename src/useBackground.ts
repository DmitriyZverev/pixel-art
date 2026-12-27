import { useEffect, useState } from 'react';
import { deleteBackground, loadBackground, saveBackground } from './backgroundStorage';
import type { Placement } from './pixelize';

export function useBackground() {
  const [{ background, isLoaded }, setState] = useState<{ background: Placement | null; isLoaded: boolean }>({
    background: null,
    isLoaded: false,
  });

  useEffect(() => {
    let isCancelled = false;
    function finish(loaded: Placement | null) {
      // A background changed while the stored one was loading is newer.
      if (!isCancelled) setState((prev) => (prev.isLoaded ? prev : { background: loaded, isLoaded: true }));
    }
    loadBackground().then(finish, (error) => {
      console.error('Failed to load the background', error);
      finish(null);
    });
    return () => {
      isCancelled = true;
    };
  }, []);

  function changeBackground(next: Placement | null) {
    if (background && background.image !== next?.image) URL.revokeObjectURL(background.image.src);
    setState({ background: next, isLoaded: true });
    (next ? saveBackground(next) : deleteBackground()).catch((error) =>
      console.error('Failed to save the background', error),
    );
  }

  return { background, isBackgroundLoaded: isLoaded, changeBackground };
}
