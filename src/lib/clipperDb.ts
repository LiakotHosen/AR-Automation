import type {
  ClipperFormatId,
  VideoLookId,
  VoiceSettings,
} from "./voicefx";
import type { ClipFxEntry, ViralClip } from "./clipperHelpers";

const DB_NAME = "jam_clipper_db";
const STORE_NAME = "kv";

export interface ClipperDraft {
  savedAt: number;
  hasBlob: boolean;
  src: string;
  sourceLink: string;
  srcKind: "link" | "upload" | "library";
  clips: ViralClip[];
  fx: Record<number, ClipFxEntry>;
  sel: number;
  title: string;
  format: ClipperFormatId;
  captions: boolean;
  look: VideoLookId;
  voice: VoiceSettings;
  link: string;
}

function openClipperDb(): Promise<IDBDatabase> {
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

async function runTx<T>(
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  const db = await openClipperDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const req = op(tx.objectStore(STORE_NAME));
    let result: T | undefined;
    if (req) {
      req.onsuccess = () => {
        result = req.result;
      };
    }
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export const saveClipperDraft = (draft: ClipperDraft) =>
  runTx("readwrite", (s) => s.put(draft, "draft")).catch(() => undefined);

export const loadClipperDraft = () =>
  runTx<ClipperDraft>("readonly", (s) => s.get("draft")).catch(() => undefined);

export const saveClipperBlob = (blob: Blob) =>
  runTx("readwrite", (s) => s.put(blob, "blob")).catch(() => undefined);

export const loadClipperBlob = () =>
  runTx<Blob>("readonly", (s) => s.get("blob")).catch(() => undefined);

export const clearClipperDb = () =>
  runTx("readwrite", (s) => s.clear()).catch(() => undefined);
