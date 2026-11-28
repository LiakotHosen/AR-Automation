import type { EditorProjectState } from "./editorTypes";

const DB_NAME = "ar_video_editor_db";
const STORE = "projects";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveEditorProject(project: EditorProjectState): Promise<void> {
  try {
    const db = await openDb();
    // Filter out volatile blob: URLs only if needed, keep serializable metadata + persistent URLs
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(project, "current");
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
    // Ignore IndexedDB quota/private-mode errors
  }
}

export async function loadEditorProject(): Promise<EditorProjectState | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get("current");
    return await new Promise<EditorProjectState | null>((res) => {
      req.onsuccess = () => {
        db.close();
        res((req.result as EditorProjectState) || null);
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

export async function clearEditorProject(): Promise<void> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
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
