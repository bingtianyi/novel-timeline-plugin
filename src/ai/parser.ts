/**
 * AI 响应解析器
 * 解析 Claude API 返回的 JSON 数据，转换为内部数据结构
 */

import type { TimelineEvent, Character } from '../shared/types';
import { generateId } from '../shared/utils';

interface RawEvent {
  storyTime: string;
  summary: string;
  characters: string[];
  location?: string;
  isTurningPoint: boolean;
  textOffset: number;
  textLength: number;
  foreshadowing?: string[];
}

interface RawCharacter {
  name: string;
  aliases: string[];
  firstAppearance?: number;
  relationships: Array<{
    targetCharacterId: string;
    relationship: string;
  }>;
}

interface RawAnalysisResponse {
  events: RawEvent[];
  characters: RawCharacter[];
  plotSummary: string;
}

export interface ParsedAnalysis {
  events: TimelineEvent[];
  characters: Character[];
  plotSummary: string;
}

export class AIResponseParser {
  /**
   * 解析 AI 返回的 JSON 响应
   * 支持纯 JSON 和 markdown code block 包裹的 JSON
   * @param response AI 返回的原始字符串
   * @param chapterIndex 当前章节索引
   * @returns 解析后的分析结果
   */
  parseTimelineResponse(response: string, chapterIndex: number): ParsedAnalysis {
    const json = this.extractJSON(response);
    const parsed = JSON.parse(json) as RawAnalysisResponse;

    if (!parsed.events || !parsed.characters || !parsed.plotSummary) {
      throw new Error('AI 响应缺少必要的字段 (events, characters, plotSummary)');
    }

    const events: TimelineEvent[] = parsed.events.map((event) => ({
      id: generateId(),
      chapterIndex,
      chapterTitle: '',
      storyTime: event.storyTime || '',
      summary: event.summary || '',
      characters: event.characters || [],
      location: event.location,
      isTurningPoint: event.isTurningPoint || false,
      textOffset: event.textOffset || 0,
      textLength: event.textLength || 0,
      foreshadowing: event.foreshadowing,
    }));

    const characters: Character[] = parsed.characters.map((char) => ({
      id: generateId(),
      name: char.name,
      aliases: char.aliases || [],
      firstAppearance: char.firstAppearance ?? chapterIndex,
      relationships: char.relationships || [],
    }));

    return {
      events,
      characters,
      plotSummary: parsed.plotSummary,
    };
  }

  /**
   * 合并多个章节的分析结果
   * 事件按 chapterIndex 排序，人物按名称去重合并
   * @param analyses 多个章节的分析结果
   * @returns 合并后的分析结果
   */
  mergeAnalyses(analyses: ParsedAnalysis[]): ParsedAnalysis {
    if (analyses.length === 0) {
      return { events: [], characters: [], plotSummary: '' };
    }

    if (analyses.length === 1) {
      return analyses[0];
    }

    // 合并所有事件并按 chapterIndex 排序
    const allEvents = analyses
      .flatMap((a) => a.events)
      .sort((a, b) => a.chapterIndex - b.chapterIndex);

    // 去重合并人物（按名称）
    const characterMap = new Map<string, Character>();

    for (const analysis of analyses) {
      for (const char of analysis.characters) {
        const existing = characterMap.get(char.name);

        if (existing) {
          // 合并 aliases（去重）
          const mergedAliases = [...new Set([...existing.aliases, ...char.aliases])];
          // 取最早的 firstAppearance
          const firstAppearance = Math.min(existing.firstAppearance, char.firstAppearance);
          // 合并 relationships（去重）
          const relationshipKeys = new Set(
            existing.relationships.map((r) => `${r.targetCharacterId}:${r.relationship}`)
          );
          const mergedRelationships = [...existing.relationships];

          for (const rel of char.relationships) {
            const key = `${rel.targetCharacterId}:${rel.relationship}`;
            if (!relationshipKeys.has(key)) {
              relationshipKeys.add(key);
              mergedRelationships.push(rel);
            }
          }

          characterMap.set(char.name, {
            ...existing,
            aliases: mergedAliases,
            firstAppearance,
            relationships: mergedRelationships,
          });
        } else {
          characterMap.set(char.name, { ...char });
        }
      }
    }

    // 合并剧情摘要
    const plotSummary = analyses
      .map((a) => a.plotSummary)
      .filter(Boolean)
      .join('\n\n');

    return {
      events: allEvents,
      characters: Array.from(characterMap.values()),
      plotSummary,
    };
  }

  /**
   * 从响应字符串中提取 JSON
   * 支持纯 JSON 和 markdown code block 包裹的 JSON
   */
  private extractJSON(response: string): string {
    const trimmed = response.trim();

    // 尝试匹配 markdown code block
    const codeBlockMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }

    // 尝试直接解析为 JSON
    try {
      JSON.parse(trimmed);
      return trimmed;
    } catch {
      // 尝试在文本中查找 JSON 对象
      const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return jsonMatch[0];
      }
    }

    throw new Error('无法从 AI 响应中提取有效的 JSON');
  }
}
