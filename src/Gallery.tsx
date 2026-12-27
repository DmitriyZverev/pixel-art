import { useEffect, useRef, useState } from 'react';
import { deleteSavedPicture, loadSavedPictures, putSavedPicture, type SavedPicture } from './galleryStorage';
import { Icon } from './Icon';
import { SIZE, toCss } from './picture';
import { PlacedImage } from './PlacedImage';

function Thumbnail({ item: { picture, background } }: { item: SavedPicture }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [backgroundUrl, setBackgroundUrl] = useState<string | null>(null);
  const file = background?.file;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setBackgroundUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, SIZE, SIZE);
    picture.canvas.forEach((row, y) =>
      row.forEach((cell, x) => {
        if (!cell) return;
        context.fillStyle = toCss(cell);
        context.fillRect(x, y, 1, 1);
      }),
    );
  }, [picture]);

  return (
    <>
      {background && backgroundUrl && <PlacedImage src={backgroundUrl} placement={background} size={SIZE} />}
      <canvas ref={canvas} width={SIZE} height={SIZE} />
    </>
  );
}

type Props = {
  current: SavedPicture | null;
  onCurrentChange: (current: SavedPicture | null) => void;
  onOpen: (item: SavedPicture) => void;
  onCreate: () => void;
  onSaveAsNew: () => void;
  onClose: () => void;
};

export function Gallery({ current, onCurrentChange, onOpen, onCreate, onSaveAsNew, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  // null while loading.
  const [items, setItems] = useState<SavedPicture[] | null>(null);

  async function run(action: () => Promise<void>) {
    try {
      await action();
      setItems(await loadSavedPictures());
    } catch (error) {
      console.error('Gallery error', error);
      window.alert('Не удалось обратиться к галерее');
    }
  }

  useEffect(() => {
    dialog.current?.showModal();
    void run(async () => {});
  }, []);

  function rename(item: SavedPicture) {
    const name = window.prompt('Название рисунка', item.name)?.trim();
    if (!name || name === item.name) return;
    void run(async () => {
      await putSavedPicture({ ...item, name });
      if (current?.id === item.id) onCurrentChange({ ...current, name });
    });
  }

  function remove(item: SavedPicture) {
    if (!window.confirm(`Удалить «${item.name}» из галереи?`)) return;
    void run(async () => {
      await deleteSavedPicture(item.id);
      if (current?.id === item.id) onCurrentChange(null);
    });
  }

  return (
    <dialog ref={dialog} className="gallery" aria-label="Галерея" onClose={onClose}>
      <div className="toolbar">
        <button onClick={onCreate}>
          <Icon name="add" />
          Новый рисунок
        </button>
        {current && (
          <button onClick={onSaveAsNew}>
            <Icon name="save_as" />
            Сохранить как новый
          </button>
        )}
        <button onClick={() => dialog.current?.close()}>
          <Icon name="close" />
          Закрыть
        </button>
      </div>
      {items?.length === 0 && <p>Здесь появятся сохранённые рисунки.</p>}
      <ul>
        {items?.map((item) => (
          <li key={item.id}>
            <button
              className="thumbnail"
              aria-label={`Открыть «${item.name}»`}
              aria-current={item.id === current?.id}
              onClick={() => onOpen(item)}
            >
              <Thumbnail item={item} />
            </button>
            <strong>{item.name}</strong>
            <small>{new Date(item.updatedAt).toLocaleString('ru', { dateStyle: 'short', timeStyle: 'short' })}</small>
            <div className="toolbar">
              <button onClick={() => rename(item)}>
                <Icon name="edit_square" />
                Переименовать
              </button>
              <button onClick={() => remove(item)}>
                <Icon name="delete" />
                Удалить
              </button>
            </div>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
