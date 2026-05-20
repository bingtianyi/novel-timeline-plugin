import { describe, it, expect, beforeEach } from 'vitest';
import { NovelDatabase } from '../../../src/storage/db';
import type { NovelAnalysis } from '../../../src/shared/types';

function createMockAnalysis(overrides: Partial<NovelAnalysis> = {}): NovelAnalysis {
  return {
    id: 'test-novel-1',
    novelTitle: '测试小说',
    url: 'https://example.com/novel/1',
    analyzedAt: '2026-05-20T10:00:00Z',
    chapters: [
      {
        index: 0,
        title: '第一章',
        content: '这是第一章的内容。',
        startPosition: 0,
        endPosition: 100,
      },
    ],
    events: [
      {
        id: 'evt-1',
        chapterIndex: 0,
        chapterTitle: '第一章',
        storyTime: '第一天',
        summary: '主角出场',
        characters: ['char-1'],
        location: '小镇',
        isTurningPoint: false,
        textOffset: 0,
        textLength: 50,
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '张三',
        aliases: ['小张'],
        firstAppearance: 0,
        relationships: [],
      },
    ],
    plotSummary: '一个测试故事。',
    ...overrides,
  };
}

describe('NovelDatabase', () => {
  let db: NovelDatabase;

  beforeEach(async () => {
    db = new NovelDatabase();
    await db.connect();
    await db.clearAll();
  });

  describe('saveNovel / getNovel', () => {
    it('应该保存并获取小说', async () => {
      const analysis = createMockAnalysis();
      await db.saveNovel(analysis);

      const result = await db.getNovel('test-novel-1');
      expect(result).not.toBeNull();
      expect(result!.id).toBe('test-novel-1');
      expect(result!.novelTitle).toBe('测试小说');
      expect(result!.chapters).toHaveLength(1);
      expect(result!.events).toHaveLength(1);
      expect(result!.characters).toHaveLength(1);
    });

    it('应该更新已存在的小说', async () => {
      const analysis = createMockAnalysis();
      await db.saveNovel(analysis);

      const updated = createMockAnalysis({ novelTitle: '更新后的标题' });
      await db.saveNovel(updated);

      const result = await db.getNovel('test-novel-1');
      expect(result!.novelTitle).toBe('更新后的标题');
    });
  });

  describe('getNovel', () => {
    it('不存在的 ID 应返回 null', async () => {
      const result = await db.getNovel('nonexistent-id');
      expect(result).toBeNull();
    });
  });

  describe('listNovels', () => {
    it('应该返回所有小说的摘要列表', async () => {
      await db.saveNovel(createMockAnalysis({ id: 'novel-1', novelTitle: '小说一', url: 'https://a.com', analyzedAt: '2026-01-01' }));
      await db.saveNovel(createMockAnalysis({ id: 'novel-2', novelTitle: '小说二', url: 'https://b.com', analyzedAt: '2026-02-01' }));

      const list = await db.listNovels();
      expect(list).toHaveLength(2);

      const ids = list.map((n) => n.id).sort();
      expect(ids).toEqual(['novel-1', 'novel-2']);

      // 摘要只包含四个字段
      for (const item of list) {
        expect(item).toHaveProperty('id');
        expect(item).toHaveProperty('novelTitle');
        expect(item).toHaveProperty('url');
        expect(item).toHaveProperty('analyzedAt');
        // 不应包含完整数据
        expect(item).not.toHaveProperty('chapters');
        expect(item).not.toHaveProperty('events');
      }
    });

    it('空数据库应返回空数组', async () => {
      const list = await db.listNovels();
      expect(list).toEqual([]);
    });
  });

  describe('deleteNovel', () => {
    it('应该删除指定小说', async () => {
      await db.saveNovel(createMockAnalysis({ id: 'novel-a' }));
      await db.saveNovel(createMockAnalysis({ id: 'novel-b' }));

      await db.deleteNovel('novel-a');

      const resultA = await db.getNovel('novel-a');
      expect(resultA).toBeNull();

      const resultB = await db.getNovel('novel-b');
      expect(resultB).not.toBeNull();
    });

    it('删除不存在的 ID 不应报错', async () => {
      await expect(db.deleteNovel('nonexistent')).resolves.toBeUndefined();
    });
  });

  describe('clearAll', () => {
    it('应该清空所有数据', async () => {
      await db.saveNovel(createMockAnalysis({ id: 'novel-1' }));
      await db.saveNovel(createMockAnalysis({ id: 'novel-2' }));

      await db.clearAll();

      const list = await db.listNovels();
      expect(list).toEqual([]);
    });
  });
});
