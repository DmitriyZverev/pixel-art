import { toPromise, transact } from './database';
import type { Document } from './document';

export type SavedPicture = Document & {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

// Pictures saved before backgrounds were supported have no such field.
type StoredPicture = Omit<SavedPicture, 'background'> & Partial<SavedPicture>;

function fromStored(item: StoredPicture): SavedPicture {
  return { ...item, background: item.background ?? null };
}

export async function loadSavedPictures(): Promise<SavedPicture[]> {
  const items: StoredPicture[] = await transact(['pictures'], 'readonly', (transaction) =>
    toPromise(transaction.objectStore('pictures').getAll()),
  );
  return items.map(fromStored).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadSavedPicture(id: string): Promise<SavedPicture | null> {
  const item: StoredPicture | undefined = await transact(['pictures'], 'readonly', (transaction) =>
    toPromise(transaction.objectStore('pictures').get(id)),
  );
  return item ? fromStored(item) : null;
}

export async function putSavedPicture(item: SavedPicture): Promise<void> {
  await transact(['pictures'], 'readwrite', (transaction) =>
    toPromise(transaction.objectStore('pictures').put(item, item.id)),
  );
}

export async function deleteSavedPicture(id: string): Promise<void> {
  await transact(['pictures'], 'readwrite', (transaction) =>
    toPromise(transaction.objectStore('pictures').delete(id)),
  );
}
