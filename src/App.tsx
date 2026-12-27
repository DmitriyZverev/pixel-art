import { useEffect, useState } from 'react';
import { createDocument } from './document';
import { Editor } from './Editor';
import { loadSession } from './session';
import './App.css';

type LoadedSession = Awaited<ReturnType<typeof loadSession>> & { isStorageAvailable: boolean };

export function App() {
  // null while loading: nothing can be drawn or saved until the stored session is known.
  const [session, setSession] = useState<LoadedSession | null>(null);

  useEffect(() => {
    let isCancelled = false;
    loadSession().then(
      (loaded) => {
        if (!isCancelled) setSession({ ...loaded, isStorageAvailable: true });
      },
      (error) => {
        console.error('Failed to load the session', error);
        if (!isCancelled) setSession({ document: createDocument(), savedPicture: null, isStorageAvailable: false });
      },
    );
    return () => {
      isCancelled = true;
    };
  }, []);

  return (
    session && (
      <Editor
        initialDocument={session.document}
        initialSavedPicture={session.savedPicture}
        isStorageAvailable={session.isStorageAvailable}
      />
    )
  );
}
