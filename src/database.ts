const NAME = 'pixel-art';
const VERSION = 2;
const STORES = ['background', 'pictures'] as const;

type StoreName = (typeof STORES)[number];

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function withStore<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => {
    for (const store of STORES) {
      if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store);
    }
  };
  const database = await toPromise(request);
  try {
    return await toPromise(run(database.transaction(name, mode).objectStore(name)));
  } finally {
    database.close();
  }
}
