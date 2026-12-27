import { useEffect, useRef, useState } from 'react';
import type { Document } from './document';
import { saveSession, type Session } from './session';

// Saves the session after every commit. Returns whether the last save has failed.
export function useAutosave(document: Document, savedPictureId: string | null, isEnabled: boolean): boolean {
  const [isFailed, setIsFailed] = useState(false);
  const pending = useRef<Session | null>(null);
  const isSaving = useRef(false);

  // Saves go one by one, so an older session never overwrites a newer one. Outdated ones are skipped.
  async function flush() {
    if (isSaving.current) return;
    isSaving.current = true;
    while (pending.current) {
      const session = pending.current;
      pending.current = null;
      try {
        await saveSession(session);
        setIsFailed(false);
      } catch (error) {
        console.error('Failed to save the session', error);
        setIsFailed(true);
      }
    }
    isSaving.current = false;
  }

  useEffect(() => {
    if (!isEnabled) return;
    pending.current = { document, savedPictureId };
    void flush();
  }, [document, savedPictureId, isEnabled]);

  return isFailed;
}
