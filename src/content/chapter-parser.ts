/**
 * 章节解析器
 * 将小说文本按章节标题模式分割为独立章节
 */

import type { Chapter } from '../shared/types';

/**
 * 匹配章节标题行起始的正则模式
 * 支持：第X章/节/回/卷/集/部/篇、Chapter X、卷X、数字.
 */
const CHAPTER_MARKER =
  /(?:^|\n)(第[零一二三四五六七八九十百千万\d]+[章节回卷集部篇]|Chapter\s+\d+|卷[零一二三四五六七八九十百千万\d]+|\d+\.)[^\n]*/gim;

export class ChapterParser {
  /**
   * 将文本按章节标题模式分割为章节列表
   */
  parseChapters(text: string): Chapter[] {
    const matches: Array<{ title: string; index: number }> = [];

    // 重置 regex 状态并收集所有匹配
    CHAPTER_MARKER.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = CHAPTER_MARKER.exec(text)) !== null) {
      const rawTitle = match[0].trim();
      // 当匹配以 \n 开头时，章节实际起始位置在 \n 之后
      const startsWithNewline = text[match.index] === '\n';
      const position = startsWithNewline ? match.index + 1 : match.index;
      matches.push({ title: rawTitle, index: position });
    }

    // 无章节匹配时返回单章
    if (matches.length === 0) {
      return [
        {
          index: 0,
          title: '全文',
          content: text.trim(),
          startPosition: 0,
          endPosition: text.length,
        },
      ];
    }

    // 按位置排序并去重
    const sorted = matches
      .sort((a, b) => a.index - b.index)
      .filter((item, i, arr) => i === 0 || item.index !== arr[i - 1].index);

    const chapters: Chapter[] = sorted.map((item, i) => {
      const start = item.index;
      const end = i + 1 < sorted.length ? sorted[i + 1].index : text.length;
      const content = text.slice(start, end).trim();

      return {
        index: i,
        title: item.title,
        content,
        startPosition: start,
        endPosition: end,
      };
    });

    return chapters;
  }
}
