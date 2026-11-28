const DB_NAME = "ar_media_blobs_db";
const STORE_NAME = "blobs";

function openMediaBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = await openMediaBlobDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(blob, id);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => {
        db.close();
        res();
      };
      tx.onerror = () => {
        db.close();
        rej(tx.error);
      };
    });
  } catch {
    // Ignore IndexedDB quota/private browsing errors
  }
}

export async function getMediaBlob(id: string): Promise<Blob | null> {
  if (typeof window === "undefined" || !id) return null;
  try {
    const db = await openMediaBlobDb();
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    return await new Promise<Blob | null>((res) => {
      req.onsuccess = () => {
        db.close();
        res((req.result as Blob) || null);
      };
      req.onerror = () => {
        db.close();
        res(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(id: string): Promise<void> {
  if (typeof window === "undefined" || !id) return;
  try {
    const db = await openMediaBlobDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    await new Promise<void>((res) => {
      tx.oncomplete = () => {
        db.close();
        res();
      };
      tx.onerror = () => {
        db.close();
        res();
      };
    });
  } catch {
    // Ignore
  }
}
