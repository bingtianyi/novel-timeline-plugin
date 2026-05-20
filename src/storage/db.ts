import { openDB, type IDBPDatabase } from 'idb';
import type { NovelAnalysis, NovelSummary } from '../shared/types';

const DB_NAME = 'novel-timeline';
const DB_VERSION = 1;
const STORE_NAME = 'novels';

export class NovelDatabase {
  private db: IDBPDatabase | null = null;

  async connect(): Promise<IDBPDatabase> {
    if (this.db) {
      return this.db;
    }

    this.db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      },
    });

    return this.db;
  }

  async saveNovel(analysis: NovelAnalysis): Promise<void> {
    const db = await this.connect();
    await db.put(STORE_NAME, analysis);
  }

  async getNovel(id: string): Promise<NovelAnalysis | null> {
    const db = await this.connect();
    const result = await db.get(STORE_NAME, id);
    return result ?? null;
  }

  async listNovels(): Promise<NovelSummary[]> {
    const db = await this.connect();
    const all = await db.getAll(STORE_NAME);
    return all.map((novel) => ({
      id: novel.id,
      novelTitle: novel.novelTitle,
      url: novel.url,
      analyzedAt: novel.analyzedAt,
    }));
  }

  async deleteNovel(id: string): Promise<void> {
    const db = await this.connect();
    await db.delete(STORE_NAME, id);
  }

  async clearAll(): Promise<void> {
    const db = await this.connect();
    await db.clear(STORE_NAME);
  }
}
