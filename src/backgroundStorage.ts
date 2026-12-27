import { withStore } from './database';
import { loadImage } from './loadImage';
import type { Placement } from './pixelize';

// Image files are too large for localStorage, so the background is kept in IndexedDB.
const KEY = 'current';

export type StoredBackground = Omit<Placement, 'image'>;

export function toStoredBackground({ image, ...stored }: Placement): StoredBackground {
  return stored;
}

export async function fromStoredBackground(stored: StoredBackground): Promise<Placement> {
  return { ...stored, image: await loadImage(stored.file) };
}

export function isSameBackground(a: StoredBackground | null, b: StoredBackground | null): boolean {
  if (!a || !b) return a === b;
  // Files are read from the database as new objects, so they are compared by id.
  const keys = ['imageId', 'centerX', 'centerY', 'width', 'height', 'angle', 'opacity'] as const;
  return keys.every((key) => a[key] === b[key]);
}

export async function loadBackground(): Promise<Placement | null> {
  const stored: StoredBackground | undefined = await withStore('background', 'readonly', (store) => store.get(KEY));
  // The background saved before ids were introduced has none.
  return stored ? fromStoredBackground({ ...stored, imageId: stored.imageId ?? '' }) : null;
}

export async function saveBackground(background: Placement): Promise<void> {
  await withStore('background', 'readwrite', (store) => store.put(toStoredBackground(background), KEY));
}

export async function deleteBackground(): Promise<void> {
  await withStore('background', 'readwrite', (store) => store.delete(KEY));
}
