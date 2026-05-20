/**
 * Claude API 客户端
 * 封装与 Anthropic Claude API 的交互逻辑
 */

import Anthropic from '@anthropic-ai/sdk';
import type { Chapter } from '../shared/types';
import { AI_CONFIG } from '../shared/constants';
import { AIResponseParser, type ParsedAnalysis } from './parser';
import { TIMELINE_ANALYSIS_PROMPT } from './prompts';

export type ProgressCallback = (completed: number, total: number) => void;

export class AIClient {
  private client: Anthropic;
  private parser: AIResponseParser;

  /**
   * 创建 AIClient 实例
   * @param apiKey Anthropic API 密钥
   * @throws 当 apiKey 为空时抛出错误
   */
  constructor(apiKey: string) {
    if (!apiKey || apiKey.trim() === '') {
      throw new Error('API key 不能为空');
    }

    this.client = new Anthropic({
      apiKey,
      baseURL: AI_CONFIG.BASE_URL,
      dangerouslyAllowBrowser: true,
    });
    this.parser = new AIResponseParser();
  }

  /**
   * 按段落边界将文本分割为指定大小的块
   * 优先在段落边界（双换行）处分割，尽量不破坏段落完整性
   * @param text 待分割的文本
   * @param chunkSize 每块的最大字符数
   * @returns 分割后的文本块数组
   */
  splitIntoChunks(text: string, chunkSize: number): string[] {
    if (text.length <= chunkSize) {
      return [text];
    }

    const chunks: string[] = [];
    let remaining = text;

    while (remaining.length > 0) {
      if (remaining.length <= chunkSize) {
        chunks.push(remaining);
        break;
      }

      // 在 chunkSize 范围内寻找最佳分割点
      let splitIndex = -1;

      // 优先在段落边界（双换行）处分割
      const paragraphBreak = remaining.lastIndexOf('\n\n', chunkSize);
      if (paragraphBreak > 0) {
        splitIndex = paragraphBreak + 2; // 包含换行符
      }

      // 其次在单换行处分割
      if (splitIndex === -1) {
        const lineBreak = remaining.lastIndexOf('\n', chunkSize);
        if (lineBreak > 0) {
          splitIndex = lineBreak + 1;
        }
      }

      // 最后在空格处分割
      if (splitIndex === -1) {
        const space = remaining.lastIndexOf(' ', chunkSize);
        if (space > 0) {
          splitIndex = space + 1;
        }
      }

      // 兜底：强制在 chunkSize 处分割
      if (splitIndex === -1) {
        splitIndex = chunkSize;
      }

      chunks.push(remaining.slice(0, splitIndex));
      remaining = remaining.slice(splitIndex);
    }

    return chunks;
  }

  /**
   * 分析单个章节
   * 如果章节内容过长会自动分块处理
   * @param chapter 章节数据
   * @returns 分析结果
   */
  async analyzeChapter(chapter: Chapter): Promise<ParsedAnalysis> {
    const chunks = this.splitIntoChunks(chapter.content, AI_CONFIG.CHUNK_SIZE);

    if (chunks.length === 1) {
      const response = await this.callClaude(chunks[0]);
      const result = this.parser.parseTimelineResponse(response, chapter.index);
      return {
        ...result,
        events: result.events.map((e) => ({
          ...e,
          chapterTitle: chapter.title,
        })),
      };
    }

    // 多块情况：逐块分析后合并
    const chunkResults: ParsedAnalysis[] = [];

    for (const chunk of chunks) {
      const response = await this.callClaude(chunk);
      const result = this.parser.parseTimelineResponse(response, chapter.index);
      chunkResults.push(result);
    }

    const merged = this.parser.mergeAnalyses(chunkResults);
    return {
      ...merged,
      events: merged.events.map((e) => ({
        ...e,
        chapterTitle: chapter.title,
      })),
    };
  }

  /**
   * 分析整部小说
   * 逐章分析并合并所有结果
   * @param chapters 章节列表
   * @param onProgress 进度回调（可选）
   * @returns 合并后的完整分析结果
   */
  async analyzeNovel(
    chapters: Chapter[],
    onProgress?: ProgressCallback
  ): Promise<ParsedAnalysis> {
    const chapterResults: ParsedAnalysis[] = [];

    for (let i = 0; i < chapters.length; i++) {
      const result = await this.analyzeChapter(chapters[i]);
      chapterResults.push(result);
      onProgress?.(i + 1, chapters.length);
    }

    return this.parser.mergeAnalyses(chapterResults);
  }

  /**
   * 调用 Claude API
   * @param content 要分析的文本内容
   * @returns AI 返回的文本响应
   */
  private async callClaude(content: string): Promise<string> {
    const message = await this.client.messages.create({
      model: AI_CONFIG.MODEL,
      max_tokens: AI_CONFIG.MAX_TOKENS,
      messages: [
        {
          role: 'user',
          content: `${TIMELINE_ANALYSIS_PROMPT}\n\n---\n\n${content}`,
        },
      ],
    });

    const textBlock = message.content.find((block) => block.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      throw new Error('AI 响应中没有文本内容');
    }

    return textBlock.text;
  }
}
