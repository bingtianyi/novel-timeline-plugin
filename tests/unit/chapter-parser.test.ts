import { describe, it, expect } from 'vitest';
import { ChapterParser } from '../../src/content/chapter-parser';

const parser = new ChapterParser();

describe('ChapterParser.parseChapters', () => {
  it('按"第X章"模式分割多章节', () => {
    const text = [
      '第一章 初入江湖',
      '少年走在山间小路上。',
      '第二章 奇遇',
      '他发现了一本古书。',
      '第三章 绝学',
      '古书中记载了绝世武功。',
    ].join('\n');

    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(3);
    expect(chapters[0].title).toBe('第一章 初入江湖');
    expect(chapters[1].title).toBe('第二章 奇遇');
    expect(chapters[2].title).toBe('第三章 绝学');
  });

  it('支持"第X节"模式', () => {
    const text = '第一节 概述\n内容一\n第二节 详述\n内容二';
    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(2);
    expect(chapters[0].title).toBe('第一节 概述');
  });

  it('支持"第X回"模式', () => {
    const text = '第一回 宴桃园豪杰三结义\n内容\n第二回 张翼德怒鞭督邮\n内容';
    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(2);
    expect(chapters[0].title).toBe('第一回 宴桃园豪杰三结义');
  });

  it('支持 Chapter X 英文模式', () => {
    const text = 'Chapter 1 The Beginning\nOnce upon a time.\nChapter 2 The Journey\nThey set off.';
    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(2);
    expect(chapters[0].title).toBe('Chapter 1 The Beginning');
  });

  it('支持数字. 模式', () => {
    const text = '1. 序章\n内容\n2. 起步\n内容';
    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(2);
    expect(chapters[0].title).toBe('1. 序章');
  });

  it('无章节标题时返回单章', () => {
    const text = '这是一段没有章节标题的纯文本内容。';
    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(1);
    expect(chapters[0].index).toBe(0);
    expect(chapters[0].title).toBe('全文');
    expect(chapters[0].content).toBe(text);
  });

  it('空文本返回单章', () => {
    const chapters = parser.parseChapters('');
    expect(chapters.length).toBe(1);
    expect(chapters[0].title).toBe('全文');
    expect(chapters[0].content).toBe('');
  });

  it('正确设置 startPosition 偏移量', () => {
    const line1 = '第一章 开始';
    const line2 = '正文内容一';
    const line3 = '第二章 继续';
    const text = [line1, line2, line3].join('\n');

    const chapters = parser.parseChapters(text);
    expect(chapters.length).toBe(2);
    expect(chapters[0].startPosition).toBe(0);
    expect(chapters[0].endPosition).toBe(text.indexOf(line3));
    expect(chapters[1].startPosition).toBe(text.indexOf(line3));
    expect(chapters[1].endPosition).toBe(text.length);
  });

  it('章节 index 按顺序递增', () => {
    const text = '第一章 A\n内容\n第二章 B\n内容\n第三章 C\n内容';
    const chapters = parser.parseChapters(text);
    expect(chapters[0].index).toBe(0);
    expect(chapters[1].index).toBe(1);
    expect(chapters[2].index).toBe(2);
  });

  it('章节 content 包含完整章节文本', () => {
    const text = '第一章 标题\n这是第一章的内容。\n第二章 标题\n这是第二章。';
    const chapters = parser.parseChapters(text);
    expect(chapters[0].content).toContain('第一章 标题');
    expect(chapters[0].content).toContain('这是第一章的内容');
    expect(chapters[1].content).toContain('第二章 标题');
    expect(chapters[1].content).toContain('这是第二章');
  });
});
