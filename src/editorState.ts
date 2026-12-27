import { isSameDocument, type Document } from './document';
import type { Color } from './palette';
import { paintCells, type Picture } from './picture';

const MAX_UNDO_STEPS = 10;

export type EditorState = {
  document: Document;
  // Documents to go back to, the most recent one last.
  history: Document[];
  // The picture with the unfinished stroke. It becomes a part of the document when the stroke ends.
  draft: Picture | null;
};

export function createEditorState(document: Document): EditorState {
  return { document, history: [], draft: null };
}

// The only way to change the document. One commit is one undo step and one save.
export function commit(state: EditorState, changes: Partial<Document>): EditorState {
  const document = { ...state.document, ...changes };
  if (isSameDocument(document, state.document)) return { ...state, draft: null };
  return { document, history: [...state.history, state.document].slice(-MAX_UNDO_STEPS), draft: null };
}

export function undo(state: EditorState): EditorState {
  const document = state.history.at(-1);
  return document ? { document, history: state.history.slice(0, -1), draft: null } : state;
}

export function paintDraft(state: EditorState, indexes: Set<number>, color: Color | null): EditorState {
  return { ...state, draft: paintCells(state.draft ?? state.document.picture, indexes, color) };
}

export function commitDraft(state: EditorState): EditorState {
  return state.draft ? commit(state, { picture: state.draft }) : state;
}
