/**
 * 集成测试：内容提取 → 章节解析 → AI 响应解析 完整流程
 */

import { describe, it, expect } from 'vitest';
import { ContentExtractor } from '../../src/content/extractor';
import { ChapterParser } from '../../src/content/chapter-parser';
import { AIResponseParser } from '../../src/ai/parser';

// ── 测试用小说文本 ──────────────────────────────────────────────

const NOVEL_TEXT = `
第一章 少年

那是一个风和日丽的清晨，少年李逸站在村口的老槐树下，望着远方连绵的山脉。
他从小便听爷爷讲起山那边的世界，那里有繁华的城池，有高深的武学，有无尽的可能。
"总有一天，我要翻过那座山。"李逸在心中暗暗发誓。
村里的王大叔走了过来，拍了拍他的肩膀："小子，又在发呆呢？"
"王大叔，我想学武。"李逸认真地说道。

第二章 命运的转折

三年后的一个雨夜，一群黑衣人闯入了村庄。
李逸从睡梦中惊醒，听到外面传来打斗声和惨叫声。
他冲出房门，看到爷爷正与三名黑衣人对峙。
"逸儿，快走！"爷爷大声喊道，同时挥出一掌，震退了面前的敌人。
那一夜，李逸失去了家园，却也踏上了一条完全不同的道路。
他在废墟中找到了爷爷留下的一本泛黄的书册——《苍穹诀》。

第三章 学艺之路

李逸辗转来到了青云山下的白云镇。
镇上有一座远近闻名的武馆——青云武馆，馆主是江湖人称"铁掌"的张天明。
"你想拜师学艺？"张天明上下打量着面前这个瘦弱的少年。
"是的，请馆主收我为徒！"李逸跪在地上，目光坚定。
张天明沉吟片刻，最终点了点头："好，我收你。但学武之路艰辛，你可有心理准备？"
"我不怕苦！"李逸斩钉截铁地回答。
从此，李逸开始了他在青云武馆的学艺生涯。
`;

// ── 模拟 AI 返回的 JSON 响应 ──────────────────────────────────

const AI_RESPONSE_CH1 = JSON.stringify({
  events: [
    {
      storyTime: '清晨',
      summary: '李逸在村口老槐树下立志要翻过山脉',
      characters: ['李逸'],
      location: '村口老槐树',
      isTurningPoint: false,
      textOffset: 0,
      textLength: 50,
    },
    {
      storyTime: '清晨',
      summary: '王大叔与李逸对话，李逸表达了学武的愿望',
      characters: ['李逸', '王大叔'],
      location: '村口',
      isTurningPoint: false,
      textOffset: 50,
      textLength: 40,
    },
  ],
  characters: [
    {
      name: '李逸',
      aliases: ['小子'],
      firstAppearance: 0,
      relationships: [
        { targetCharacterId: '王大叔', relationship: '长辈晚辈' },
      ],
    },
    {
      name: '王大叔',
      aliases: [],
      firstAppearance: 0,
      relationships: [
        { targetCharacterId: '李逸', relationship: '长辈晚辈' },
      ],
    },
  ],
  plotSummary: '少年李逸立志学武，渴望翻过山脉探索外面的世界。',
});

const AI_RESPONSE_CH2 = JSON.stringify({
  events: [
    {
      storyTime: '三年后的雨夜',
      summary: '黑衣人袭击村庄，李逸的爷爷为保护他与敌人对峙',
      characters: ['李逸', '爷爷', '黑衣人'],
      location: '村庄',
      isTurningPoint: true,
      textOffset: 0,
      textLength: 80,
    },
    {
      storyTime: '雨夜',
      summary: '李逸失去家园，在废墟中发现爷爷留下的《苍穹诀》',
      characters: ['李逸'],
      location: '村庄废墟',
      isTurningPoint: true,
      textOffset: 80,
      textLength: 60,
    },
  ],
  characters: [
    {
      name: '李逸',
      aliases: ['逸儿'],
      firstAppearance: 0,
      relationships: [
        { targetCharacterId: '爷爷', relationship: '祖孙' },
      ],
    },
    {
      name: '爷爷',
      aliases: [],
      firstAppearance: 1,
      relationships: [
        { targetCharacterId: '李逸', relationship: '祖孙' },
      ],
    },
  ],
  plotSummary: '命运的转折点：村庄被袭，李逸失去家园，获得爷爷留下的武功秘籍。',
});

const AI_RESPONSE_CH3 = JSON.stringify({
  events: [
    {
      storyTime: '数日后',
      summary: '李逸来到白云镇，请求青云武馆馆主收他为徒',
      characters: ['李逸', '张天明'],
      location: '青云武馆',
      isTurningPoint: true,
      textOffset: 0,
      textLength: 70,
    },
    {
      storyTime: '入门当日',
      summary: '张天明答应收李逸为徒，李逸正式开始学艺之路',
      characters: ['李逸', '张天明'],
      location: '青云武馆',
      isTurningPoint: false,
      textOffset: 70,
      textLength: 50,
    },
  ],
  characters: [
    {
      name: '李逸',
      aliases: [],
      firstAppearance: 0,
      relationships: [
        { targetCharacterId: '张天明', relationship: '师徒' },
      ],
    },
    {
      name: '张天明',
      aliases: ['铁掌'],
      firstAppearance: 2,
      relationships: [
        { targetCharacterId: '李逸', relationship: '师徒' },
      ],
    },
  ],
  plotSummary: '李逸拜师学艺，正式踏上武学之路。',
});

// ── 测试用带广告的文本 ──────────────────────────────────────────

const NOVEL_TEXT_WITH_ADS = `
第一章 少年

那是一个风和日丽的清晨，少年李逸站在村口的老槐树下。
请收藏本站，更多精彩内容等你来！
他从小便听爷爷讲起山那边的世界。
最新网址已更换，请及时更新书签。
"总有一天，我要翻过那座山。"李逸在心中暗暗发誓。
手机阅读请访问 m.example.com
天才一秒记住本站地址
第二章 命运的转折

三年后的一个雨夜，一群黑衣人闯入了村庄。
推荐票投起来，月票也别忘了！
李逸从睡梦中惊醒，听到外面传来打斗声。
百度搜索本站最新章节
那一夜，李逸失去了家园。
点击下一页继续阅读
`;

// ── 测试用例 ──────────────────────────────────────────────────

describe('内容提取 → 章节解析 → AI 响应解析 集成流程', () => {
  const chapterParser = new ChapterParser();
  const aiParser = new AIResponseParser();

  describe('端到端流程', () => {
    it('应完整解析三章小说并验证事件、转折点和人物关系', () => {
      // 1. 用 ChapterParser 解析出章节
      const chapters = chapterParser.parseChapters(NOVEL_TEXT);

      // 2. 验证章节数量 >= 3
      expect(chapters.length).toBeGreaterThanOrEqual(3);
      expect(chapters[0].title).toContain('第一章');
      expect(chapters[1].title).toContain('第二章');
      expect(chapters[2].title).toContain('第三章');

      // 3. 分别用 AIResponseParser 解析每章的 AI 响应
      const analysis1 = aiParser.parseTimelineResponse(AI_RESPONSE_CH1, 0);
      const analysis2 = aiParser.parseTimelineResponse(AI_RESPONSE_CH2, 1);
      const analysis3 = aiParser.parseTimelineResponse(AI_RESPONSE_CH3, 2);

      // 4. 验证事件数量
      expect(analysis1.events).toHaveLength(2);
      expect(analysis2.events).toHaveLength(2);
      expect(analysis3.events).toHaveLength(2);

      // 5. 验证转折点标记
      // 第一章：无转折点
      expect(analysis1.events.some((e) => e.isTurningPoint)).toBe(false);
      // 第二章：两个事件都是转折点
      expect(analysis2.events.every((e) => e.isTurningPoint)).toBe(true);
      // 第三章：第一个事件是转折点
      expect(analysis3.events[0].isTurningPoint).toBe(true);

      // 6. 合并所有章节的分析结果
      const merged = aiParser.mergeAnalyses([analysis1, analysis2, analysis3]);

      // 7. 验证合并后的总事件数
      expect(merged.events).toHaveLength(6);

      // 8. 验证事件按 chapterIndex 排序
      for (let i = 1; i < merged.events.length; i++) {
        expect(merged.events[i].chapterIndex).toBeGreaterThanOrEqual(
          merged.events[i - 1].chapterIndex
        );
      }

      // 9. 验证人物去重合并（李逸出现在所有章节中）
      const liYi = merged.characters.find((c) => c.name === '李逸');
      expect(liYi).toBeDefined();
      // 应合并了所有别名
      expect(liYi!.aliases).toContain('小子');
      expect(liYi!.aliases).toContain('逸儿');
      // firstAppearance 应为最早的 0
      expect(liYi!.firstAppearance).toBe(0);
      // 应包含多条关系
      expect(liYi!.relationships.length).toBeGreaterThanOrEqual(3);

      // 10. 验证其他人物也被正确合并
      const grandpa = merged.characters.find((c) => c.name === '爷爷');
      expect(grandpa).toBeDefined();
      expect(grandpa!.relationships.some((r) => r.relationship === '祖孙')).toBe(true);

      const zhangTianming = merged.characters.find((c) => c.name === '张天明');
      expect(zhangTianming).toBeDefined();
      expect(zhangTianming!.aliases).toContain('铁掌');

      // 11. 验证剧情摘要合并
      expect(merged.plotSummary).toContain('少年李逸');
      expect(merged.plotSummary).toContain('命运的转折');
      expect(merged.plotSummary).toContain('武学之路');
    });
  });

  describe('ContentExtractor.cleanText 与 ChapterParser 配合', () => {
    it('清洗广告后再解析章节，结果不应包含广告内容', () => {
      const extractor = new ContentExtractor();

      // 1. 先用 cleanText 清洗带广告的文本
      const cleaned = extractor.cleanText(NOVEL_TEXT_WITH_ADS);

      // 2. 验证广告内容已被移除
      expect(cleaned).not.toContain('请收藏本站');
      expect(cleaned).not.toContain('最新网址');
      expect(cleaned).not.toContain('手机阅读');
      expect(cleaned).not.toContain('天才一秒记住');
      expect(cleaned).not.toContain('推荐票');
      expect(cleaned).not.toContain('月票');
      expect(cleaned).not.toContain('百度搜索');
      expect(cleaned).not.toContain('点击下一页');

      // 3. 验证正文内容仍然保留
      expect(cleaned).toContain('风和日丽的清晨');
      expect(cleaned).toContain('李逸');
      expect(cleaned).toContain('翻过那座山');
      expect(cleaned).toContain('黑衣人闯入了村庄');

      // 4. 用 ChapterParser 解析清洗后的文本
      const chapters = chapterParser.parseChapters(cleaned);

      // 5. 验证章节数量正确
      expect(chapters.length).toBeGreaterThanOrEqual(2);

      // 6. 验证章节内容不含广告
      for (const chapter of chapters) {
        expect(chapter.content).not.toContain('请收藏本站');
        expect(chapter.content).not.toContain('最新网址');
        expect(chapter.content).not.toContain('手机阅读');
        expect(chapter.content).not.toContain('天才一秒记住');
        expect(chapter.content).not.toContain('推荐票');
        expect(chapter.content).not.toContain('月票');
        expect(chapter.content).not.toContain('百度搜索');
        expect(chapter.content).not.toContain('点击下一页');
      }
    });

    it('清洗空行后章节内容应更紧凑', () => {
      const extractor = new ContentExtractor();

      const raw = `第一章 测试

正文第一行


正文第二行


请收藏本站


正文第三行`;

      const cleaned = extractor.cleanText(raw);
      const chapters = chapterParser.parseChapters(cleaned);

      expect(chapters.length).toBeGreaterThanOrEqual(1);
      // 清洗后不应有连续空行
      expect(chapters[0].content).not.toMatch(/\n{3,}/);
      // 正文应保留
      expect(chapters[0].content).toContain('正文第一行');
      expect(chapters[0].content).toContain('正文第二行');
      expect(chapters[0].content).toContain('正文第三行');
      // 广告应被移除
      expect(chapters[0].content).not.toContain('请收藏本站');
    });
  });
});
