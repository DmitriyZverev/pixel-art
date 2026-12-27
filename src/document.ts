import { createPicture, isEmptyPicture, type Picture } from './picture';
import type { Placement } from './pixelize';

// Everything that is saved and can be undone. Never mutated: every change creates a new object.
export type Document = {
  picture: Picture;
  background: Placement | null;
};

export function createDocument(): Document {
  return { picture: createPicture(), background: null };
}

function isSameBackground(a: Placement | null, b: Placement | null): boolean {
  if (!a || !b) return a === b;
  // Files are read from the database as new objects, so they are compared by id.
  const keys = ['imageId', 'centerX', 'centerY', 'width', 'height', 'angle', 'opacity'] as const;
  return keys.every((key) => a[key] === b[key]);
}

// Pictures are compared by reference, which is enough as long as unchanged ones are not copied.
export function isSameDocument(a: Document, b: Document): boolean {
  return a.picture === b.picture && isSameBackground(a.background, b.background);
}

export function isEmptyDocument({ picture, background }: Document): boolean {
  return !background && isEmptyPicture(picture);
}
