import type { StoredBackground } from './backgroundStorage';
import { withStore } from './database';
import type { Picture } from './picture';

export type SavedPicture = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  picture: Picture;
  background: StoredBackground | null;
};

// Pictures saved before backgrounds were supported have no such field.
type StoredPicture = Omit<SavedPicture, 'background'> & Partial<SavedPicture>;

function fromStored(item: StoredPicture): SavedPicture {
  return { ...item, background: item.background ?? null };
}

export async function loadSavedPictures(): Promise<SavedPicture[]> {
  const items: StoredPicture[] = await withStore('pictures', 'readonly', (store) => store.getAll());
  return items.map(fromStored).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadSavedPicture(id: string): Promise<SavedPicture | undefined> {
  const item: StoredPicture | undefined = await withStore('pictures', 'readonly', (store) => store.get(id));
  return item && fromStored(item);
}

export async function putSavedPicture(item: SavedPicture): Promise<void> {
  await withStore('pictures', 'readwrite', (store) => store.put(item, item.id));
}

export async function deleteSavedPicture(id: string): Promise<void> {
  await withStore('pictures', 'readwrite', (store) => store.delete(id));
}
