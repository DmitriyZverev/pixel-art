import { toPromise, transact } from './database';
import { createDocument, type Document } from './document';
import { loadSavedPicture, type SavedPicture } from './galleryStorage';
import { loadLegacySession, removeLegacySession } from './legacySession';
import { isPicture, type Picture } from './picture';
import type { Placement } from './pixelize';

// What is restored after a page reload.
export type Session = {
  document: Document;
  // The gallery item that is open, null for a document that is not in the gallery yet.
  savedPictureId: string | null;
};

const VERSION = 1;
const SESSION_KEY = 'current';
const FILE_KEY = 'backgroundFile';

// The file is stored apart, so that it is not written again after every stroke.
type StoredSession = {
  version: number;
  picture: Picture;
  background: Omit<Placement, 'file'> | null;
  savedPictureId: string | null;
};

type StoredFile = Pick<Placement, 'imageId' | 'file'>;

export async function saveSession({ document: { picture, background }, savedPictureId }: Session): Promise<void> {
  await transact(['session'], 'readwrite', async (transaction) => {
    const store = transaction.objectStore('session');
    if (background) {
      const { file, ...placement } = background;
      const session: StoredSession = { version: VERSION, picture, background: placement, savedPictureId };
      store.put(session, SESSION_KEY);
      const stored: StoredFile | undefined = await toPromise(store.get(FILE_KEY));
      if (stored?.imageId !== background.imageId) {
        store.put({ imageId: background.imageId, file } satisfies StoredFile, FILE_KEY);
      }
    } else {
      const session: StoredSession = { version: VERSION, picture, background: null, savedPictureId };
      store.put(session, SESSION_KEY);
      store.delete(FILE_KEY);
    }
  });
}

async function loadStoredSession(): Promise<Session | null> {
  const [session, file] = await transact(['session'], 'readonly', (transaction) => {
    const store = transaction.objectStore('session');
    return Promise.all([
      toPromise<StoredSession | undefined>(store.get(SESSION_KEY)),
      toPromise<StoredFile | undefined>(store.get(FILE_KEY)),
    ]);
  });
  if (!session) return null;
  if (session.version !== VERSION || !isPicture(session.picture)) throw new Error('Unknown session format');
  const background = session.background && file ? { ...session.background, file: file.file } : null;
  return { document: { picture: session.picture, background }, savedPictureId: session.savedPictureId };
}

async function migrateLegacySession(): Promise<Session | null> {
  const session = await loadLegacySession();
  if (!session) return null;
  await saveSession(session);
  await removeLegacySession();
  return session;
}

export async function loadSession(): Promise<{ document: Document; savedPicture: SavedPicture | null }> {
  const session = (await loadStoredSession()) ?? (await migrateLegacySession());
  if (!session) return { document: createDocument(), savedPicture: null };
  const { document, savedPictureId } = session;
  const savedPicture = savedPictureId === null ? null : await loadSavedPicture(savedPictureId);
  // Unsaved changes are detected by reference, so an equal picture must be the same object.
  if (savedPicture && JSON.stringify(savedPicture.picture) === JSON.stringify(document.picture)) {
    return { document: { ...document, picture: savedPicture.picture }, savedPicture };
  }
  return { document, savedPicture };
}
