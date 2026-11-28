import type { AnalyzedGame } from "@/types/chess";

const DB_NAME = "rondan-chesslab-cache";
const DB_VERSION = 1;
const STORE_NAME = "analyzed_games";

interface StoredRecord {
  cacheKey: string;
  username: string;
  gameId: string;
  depth: number;
  analyzedAt: number;
  data: AnalyzedGame;
}

const memoryFallback = new Map<string, StoredRecord>();

function makeKey(username: string, gameId: string): string {
  return `${username.toLowerCase()}::${gameId}`;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "cacheKey" });
          store.createIndex("username", "username", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadCachedAnalysesForUser(
  username: string
): Promise<Record<string, AnalyzedGame>> {
  const cleanUser = username.toLowerCase();
  const result: Record<string, AnalyzedGame> = {};

  const db = await openDb();
  if (!db) {
    for (const rec of memoryFallback.values()) {
      if (rec.username === cleanUser) {
        result[rec.gameId] = rec.data;
      }
    }
    return result;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("username");
      const req = idx.getAll(IDBKeyRange.only(cleanUser));

      req.onsuccess = () => {
        const rows = (req.result || []) as StoredRecord[];
        for (const row of rows) {
          result[row.gameId] = row.data;
        }
        resolve(result);
      };
      req.onerror = () => resolve(result);
    } catch {
      resolve(result);
    }
  });
}

export async function saveCachedAnalysis(analyzed: AnalyzedGame): Promise<void> {
  const cleanUser = analyzed.username.toLowerCase();
  const record: StoredRecord = {
    cacheKey: makeKey(cleanUser, analyzed.game.id),
    username: cleanUser,
    gameId: analyzed.game.id,
    depth: analyzed.depth,
    analyzedAt: analyzed.analyzedAt,
    data: analyzed,
  };

  memoryFallback.set(record.cacheKey, record);

  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearCachedAnalysesForUser(username: string): Promise<void> {
  const cleanUser = username.toLowerCase();
  for (const [key, val] of memoryFallback.entries()) {
    if (val.username === cleanUser) {
      memoryFallback.delete(key);
    }
  }

  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const idx = store.index("username");
      const cursorReq = idx.openCursor(IDBKeyRange.only(cleanUser));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function loadSolvedPuzzleIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem("rondan-chesslab-solved-puzzles");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSolvedPuzzleIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      "rondan-chesslab-solved-puzzles",
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // ignore quota issues
  }
}
