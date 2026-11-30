// Client-side outbox persisted in IndexedDB so offline entries survive
// reloads, app restarts, and browser restarts until they sync.

export interface PendingTransaction {
  clientId: string;
  type: "INCOME" | "EXPENSE";
  accountId: string;
  accountName: string;
  categoryId: string;
  categoryName: string;
  amount: string;
  reason: string;
  date: string;
  status: "pending" | "failed";
  error: string | null;
  attempts: number;
  createdAt: string;
}

export type NewPendingTransaction = Omit<
  PendingTransaction,
  "status" | "error" | "attempts" | "createdAt"
>;

const DB_NAME = "wallet-offline";
const DB_VERSION = 1;
const STORE_NAME = "pending-transactions";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "clientId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB open blocked."));
  });
}

export async function enqueueTransaction(
  input: NewPendingTransaction,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({
        ...input,
        status: "pending",
        error: null,
        attempts: 0,
        createdAt: new Date().toISOString(),
      } satisfies PendingTransaction);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function listPendingTransactions(): Promise<
  PendingTransaction[]
> {
  const db = await openDatabase();
  try {
    const items = await new Promise<PendingTransaction[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result as PendingTransaction[]);
      request.onerror = () => reject(request.error);
    });
    return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } finally {
    db.close();
  }
}

export async function removePendingTransaction(
  clientId: string,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(clientId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function updatePendingTransaction(
  clientId: string,
  update: (item: PendingTransaction) => PendingTransaction,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const getRequest = store.get(clientId);
      getRequest.onsuccess = () => {
        const existing = getRequest.result as PendingTransaction | undefined;
        if (existing) {
          store.put(update(existing));
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
