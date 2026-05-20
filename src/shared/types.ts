/**
 * 共享类型定义
 * Novel Timeline Plugin 的核心数据类型
 */

export interface TimelineEvent {
  id: string;
  chapterIndex: number;
  chapterTitle: string;
  storyTime: string;
  summary: string;
  characters: string[];
  location?: string;
  isTurningPoint: boolean;
  domSelector?: string;
  textOffset: number;
  textLength: number;
  foreshadowing?: string[];
}

export interface CharacterRelationship {
  targetCharacterId: string;
  relationship: string;
}

export interface Character {
  id: string;
  name: string;
  aliases: string[];
  firstAppearance: number;
  relationships: CharacterRelationship[];
}

export interface Chapter {
  index: number;
  title: string;
  content: string;
  startPosition: number;
  endPosition: number;
}

export interface NovelAnalysis {
  id: string;
  novelTitle: string;
  url: string;
  analyzedAt: string;
  chapters: Chapter[];
  events: TimelineEvent[];
  characters: Character[];
  plotSummary: string;
}

export interface NovelSummary {
  id: string;
  novelTitle: string;
  url: string;
  analyzedAt: string;
}

/**
 * Chrome Extension 消息类型
 * 使用 discriminated union 模式实现类型安全的消息传递
 */
export type MessageType =
  | { type: 'EXTRACT_CONTENT'; payload: { url: string; tabId?: number } }
  | { type: 'ANALYZE_NOVEL'; payload: { content: string; url: string } }
  | { type: 'ANALYSIS_COMPLETE'; payload: { analysis: NovelAnalysis } }
  | { type: 'ANALYSIS_PROGRESS'; payload: { completed: number; total: number } }
  | { type: 'JUMP_TO_POSITION'; payload: { domSelector: string; textOffset: number } }
  | { type: 'GET_ANALYSIS'; payload: { novelId: string } }
  | { type: 'TOGGLE_PANEL'; payload?: { tabId?: number } }
  | { type: 'ERROR'; payload: { message: string; code?: string } };
