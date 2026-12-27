import { useCallback, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent } from 'react';
import { getBrushOrigin, getLineIndexes, type Brush, type Point } from './brush';
import { BrushOutline } from './BrushOutline';
import { BrushSettings } from './BrushSettings';
import { createDocument, isEmptyDocument, isSameDocument, type Document } from './document';
import { commit, commitDraft, createEditorState, paintDraft, undo } from './editorState';
import { Gallery } from './Gallery';
import { putSavedPicture, type SavedPicture } from './galleryStorage';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { ImageOverlay } from './ImageOverlay';
import { loadImage } from './loadImage';
import { DEFAULT_COLOR, PALETTE } from './palette';
import { createPicture, isEmptyPicture, isSameCell, mergeCanvas, SIZE, toCss } from './picture';
import { createPlacement, pixelize, type Placement } from './pixelize';
import { PlacedImage } from './PlacedImage';
import { PlacementControls } from './PlacementControls';
import { useAutosave } from './useAutosave';

// Distance between the centres of neighbouring pegs, not the bead diameter.
const PITCH_MM = 2.8;

type Tool = 'pencil' | 'eraser';

const TOOLS: { tool: Tool; name: string; icon: IconName }[] = [
  { tool: 'pencil', name: 'Карандаш', icon: 'edit' },
  { tool: 'eraser', name: 'Стёрка', icon: 'ink_eraser' },
];

const DEFAULT_BRUSH: Brush = { size: 1, shape: 'circle' };

// In cells, not rounded. May lie outside the board: the pointer is captured while drawing.
function getBoardPoint(event: PointerEvent<HTMLDivElement>): Point {
  const board = event.currentTarget;
  const rect = board.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left - board.clientLeft) / board.clientWidth) * SIZE,
    y: ((event.clientY - rect.top - board.clientTop) / board.clientHeight) * SIZE,
  };
}

type Props = {
  initialDocument: Document;
  initialSavedPicture: SavedPicture | null;
  isStorageAvailable: boolean;
};

export function Editor({ initialDocument, initialSavedPicture, isStorageAvailable }: Props) {
  const [state, setState] = useState(() => createEditorState(initialDocument));
  const { document, history, draft } = state;
  const { background } = document;
  const picture = draft ?? document.picture;
  // The gallery item that is open, null for a document that is not in the gallery yet.
  const [savedPicture, setSavedPicture] = useState(initialSavedPicture);
  const isAutosaveFailed = useAutosave(document, savedPicture?.id ?? null, isStorageAvailable);
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [tool, setTool] = useState<Tool>('pencil');
  const [brushes, setBrushes] = useState<Record<Tool, Brush>>({ pencil: DEFAULT_BRUSH, eraser: DEFAULT_BRUSH });
  const brush = brushes[tool];
  // Where the brush is while the pointer is over the board.
  const [hoveredOrigin, setHoveredOrigin] = useState<Point | null>(null);
  // Not null while an image is being positioned on the board.
  const [positioning, setPositioning] = useState<{ image: HTMLImageElement; placement: Placement } | null>(null);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // The brush origin at the previous pointer event of the current stroke.
  const lastOrigin = useRef<Point | null>(null);

  // Fast movement skips cells between pointer events, so they are joined by a line.
  function paintLine(from: Point, to: Point) {
    const indexes = getLineIndexes(from, to, brush);
    setState((prev) => paintDraft(prev, indexes, tool === 'eraser' ? null : color));
  }

  function clear() {
    if (isEmptyPicture(picture) || !window.confirm('Очистить холст?')) return;
    setState((prev) => commit(prev, { picture: createPicture() }));
  }

  const hasUnsavedChanges = savedPicture ? !isSameDocument(savedPicture, document) : !isEmptyDocument(document);

  async function saveToGallery(item: SavedPicture) {
    try {
      await putSavedPicture(item);
      setSavedPicture(item);
      setIsGalleryOpen(false);
    } catch (error) {
      console.error('Failed to save the picture to the gallery', error);
      window.alert('Не удалось сохранить рисунок');
    }
  }

  function saveAsNew() {
    const now = Date.now();
    const defaultName = savedPicture ? `${savedPicture.name} (копия)` : `Рисунок ${new Date(now).toLocaleDateString('ru')}`;
    const name = window.prompt('Название рисунка', defaultName);
    if (name === null) return;
    void saveToGallery({
      id: crypto.randomUUID(),
      name: name.trim() || defaultName,
      createdAt: now,
      updatedAt: now,
      ...document,
    });
  }

  function save() {
    if (savedPicture) void saveToGallery({ ...savedPicture, ...document, updatedAt: Date.now() });
    else saveAsNew();
  }

  // The undo history is dropped, otherwise it would lead to a picture of another gallery item.
  function openPicture(item: SavedPicture | null) {
    if (hasUnsavedChanges && !window.confirm('Несохранённые изменения рисунка пропадут. Продолжить?')) return;
    const { picture, background } = item ?? createDocument();
    setState(createEditorState({ picture, background }));
    setSavedPicture(item);
    setIsGalleryOpen(false);
  }

  async function startPositioning(file: Blob, placement?: Placement) {
    try {
      const image = await loadImage(file);
      setPositioning({ image, placement: placement ?? createPlacement(image, file, SIZE) });
    } catch (error) {
      console.error('Failed to open the image', error);
      window.alert('Не удалось открыть картинку');
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Otherwise choosing the same file again would not fire the event.
    event.target.value = '';
    if (file) void startPositioning(file);
  }

  const updatePlacement = useCallback((update: (placement: Placement) => Placement) => {
    setPositioning((prev) => prev && { ...prev, placement: update(prev.placement) });
  }, []);

  function applyPixels() {
    if (!positioning) return;
    const layer = pixelize(positioning.image, positioning.placement, SIZE);
    setState((prev) => commit(prev, { picture: mergeCanvas(prev.document.picture, layer) }));
    setPositioning(null);
  }

  function applyBackground() {
    if (!positioning) return;
    setState((prev) => commit(prev, { background: positioning.placement }));
    setPositioning(null);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const origin = getBrushOrigin(getBoardPoint(event), brush);
    lastOrigin.current = origin;
    setHoveredOrigin(origin);
    paintLine(origin, origin);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const origin = getBrushOrigin(getBoardPoint(event), brush);
    setHoveredOrigin((prev) => (prev?.x === origin.x && prev.y === origin.y ? prev : origin));
    const last = lastOrigin.current;
    if (!last) return;
    if (origin.x === last.x && origin.y === last.y) return;
    lastOrigin.current = origin;
    paintLine(last, origin);
  }

  function handleStrokeEnd() {
    lastOrigin.current = null;
    setState(commitDraft);
  }

  return (
    <main>
      <aside className="tools">
        {TOOLS.map((item) => (
          <button key={item.tool} aria-pressed={item.tool === tool} onClick={() => setTool(item.tool)}>
            <Icon name={item.icon} />
            {item.name}
          </button>
        ))}
      </aside>

      <div className="workspace">
        {(!isStorageAvailable || isAutosaveFailed) && (
          <p className="warning" role="alert">
            Хранилище браузера недоступно: после закрытия страницы изменения пропадут.
          </p>
        )}
        <div className="toolbar">
          {positioning ? (
            <>
              <PlacementControls
                image={positioning.image}
                placement={positioning.placement}
                size={SIZE}
                onChange={updatePlacement}
              />
              <button onClick={applyPixels}>
                <Icon name="grid_on" />
                Пикселизировать
              </button>
              <button onClick={applyBackground}>
                <Icon name="wallpaper" />
                Сохранить как фон
              </button>
              <button onClick={() => setPositioning(null)}>
                <Icon name="close" />
                Отмена
              </button>
            </>
          ) : (
            <>
              {savedPicture && <span className="picture-name">{savedPicture.name}</span>}
              <button disabled={history.length === 0} onClick={() => setState(undo)}>
                <Icon name="undo" />
                Назад
              </button>
              <button onClick={clear}>
                <Icon name="delete_sweep" />
                Очистить
              </button>
              <button disabled={!hasUnsavedChanges} onClick={save}>
                <Icon name="save" />
                Сохранить
              </button>
              <button onClick={() => setIsGalleryOpen(true)}>
                <Icon name="photo_library" />
                Галерея
              </button>
              <button onClick={() => window.print()}>
                <Icon name="print" />
                Печать
              </button>
              <button onClick={() => fileInput.current?.click()}>
                <Icon name="add_photo_alternate" />
                Загрузить картинку
              </button>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleFileChange} />
              {background && (
                <>
                  <button onClick={() => startPositioning(background.file, background)}>
                    <Icon name="tune" />
                    Изменить фон
                  </button>
                  <button onClick={() => setState((prev) => commit(prev, { background: null }))}>
                    <Icon name="hide_image" />
                    Убрать фон
                  </button>
                </>
              )}
            </>
          )}
        </div>

        <div className="board-area">
          {background && (
            // Hidden while it is being repositioned, the overlay shows it instead.
            <div className="image-background" hidden={positioning?.placement.imageId === background.imageId}>
              <PlacedImage placement={background} size={SIZE} />
            </div>
          )}
          <div
            className="board"
            style={{ gridTemplateColumns: `repeat(${SIZE}, 1fr)`, '--print-size': `${SIZE * PITCH_MM}mm` } as CSSProperties}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoveredOrigin(null)}
            onLostPointerCapture={handleStrokeEnd}
          >
            {picture.canvas.flat().map((cell, index) => (
              <div key={index} className="cell" style={{ background: cell ? toCss(cell) : undefined }} />
            ))}
          </div>
          {hoveredOrigin && !positioning && <BrushOutline origin={hoveredOrigin} brush={brush} />}
          {positioning && <ImageOverlay placement={positioning.placement} size={SIZE} onChange={updatePlacement} />}
        </div>
      </div>

      <aside className="settings">
        {tool === 'pencil' && (
          <div className="palette">
            {PALETTE.map((group) => (
              <div key={group.name} className="shades" role="group" aria-label={group.name}>
                {group.colors.map((item, index) => (
                  <button
                    key={toCss(item)}
                    className="swatch"
                    style={{ background: toCss(item) }}
                    aria-label={`${group.name} ${index + 1}`}
                    aria-pressed={isSameCell(item, color)}
                    onClick={() => setColor(item)}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
        <BrushSettings brush={brush} onChange={(next) => setBrushes((prev) => ({ ...prev, [tool]: next }))} />
      </aside>

      {isGalleryOpen && (
        <Gallery
          current={savedPicture}
          onCurrentChange={setSavedPicture}
          onOpen={openPicture}
          onCreate={() => openPicture(null)}
          onSaveAsNew={saveAsNew}
          onClose={() => setIsGalleryOpen(false)}
        />
      )}
    </main>
  );
}
