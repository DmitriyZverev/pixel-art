const NAME = 'pixel-art';
const VERSION = 3;
// The background store is only read to migrate data of older versions.
const STORES = ['background', 'pictures', 'session'] as const;

type StoreName = (typeof STORES)[number];

export function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Resolves when the changes are committed. If anything fails, none of them are applied.
export async function transact<T>(
  names: StoreName[],
  mode: IDBTransactionMode,
  run: (transaction: IDBTransaction) => Promise<T>,
): Promise<T> {
  const request = indexedDB.open(NAME, VERSION);
  request.onupgradeneeded = () => {
    for (const store of STORES) {
      if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store);
    }
  };
  const database = await toPromise(request);
  try {
    const transaction = database.transaction(names, mode);
    const completion = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error ?? new Error('The transaction was aborted'));
    });
    const result = run(transaction).catch((error) => {
      try {
        transaction.abort();
      } catch {
        // Already aborted by the failed request.
      }
      throw error;
    });
    return (await Promise.all([result, completion]))[0];
  } finally {
    database.close();
  }
}
