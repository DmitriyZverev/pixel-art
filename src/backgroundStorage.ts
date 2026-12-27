import { loadImage } from './loadImage';
import type { Placement } from './pixelize';

// Image files are too large for localStorage, so the background is kept in IndexedDB.
const DATABASE = 'pixel-art';
const STORE = 'background';
const KEY = 'current';

type StoredBackground = Omit<Placement, 'image'>;

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  const database = await toPromise(request);
  try {
    return await toPromise(run(database.transaction(STORE, mode).objectStore(STORE)));
  } finally {
    database.close();
  }
}

export async function loadBackground(): Promise<Placement | null> {
  const stored: StoredBackground | undefined = await withStore('readonly', (store) => store.get(KEY));
  return stored ? { ...stored, image: await loadImage(stored.file) } : null;
}

export async function saveBackground({ image, ...stored }: Placement): Promise<void> {
  await withStore('readwrite', (store) => store.put(stored satisfies StoredBackground, KEY));
}

export async function deleteBackground(): Promise<void> {
  await withStore('readwrite', (store) => store.delete(KEY));
}
