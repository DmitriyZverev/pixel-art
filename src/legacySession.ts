import { toPromise, transact } from './database';
import { createPicture, isPicture, type Picture } from './picture';
import type { Placement } from './pixelize';
import type { Session } from './session';

// Before sessions, the picture was kept in localStorage and the background in a store of its own.
const PICTURE_KEY = 'picture';
const SAVED_PICTURE_ID_KEY = 'savedPictureId';
const BACKGROUND_KEY = 'current';

function loadPicture(): Picture | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PICTURE_KEY) ?? 'null');
    return isPicture(value) ? value : null;
  } catch (error) {
    console.error('Failed to read the picture from localStorage', error);
    return null;
  }
}

export async function loadLegacySession(): Promise<Session | null> {
  const picture = loadPicture();
  const stored: Placement | undefined = await transact(['background'], 'readonly', (transaction) =>
    toPromise(transaction.objectStore('background').get(BACKGROUND_KEY)),
  );
  if (!picture && !stored) return null;
  // The background saved before ids were introduced has none.
  const background = stored ? { ...stored, imageId: stored.imageId ?? '' } : null;
  return {
    document: { picture: picture ?? createPicture(), background },
    savedPictureId: localStorage.getItem(SAVED_PICTURE_ID_KEY),
  };
}

export async function removeLegacySession(): Promise<void> {
  await transact(['background'], 'readwrite', (transaction) =>
    toPromise(transaction.objectStore('background').delete(BACKGROUND_KEY)),
  );
  localStorage.removeItem(PICTURE_KEY);
  localStorage.removeItem(SAVED_PICTURE_ID_KEY);
}
