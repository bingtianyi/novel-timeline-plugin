/**
 * AI 提示词定义
 * 用于指导 Claude 分析小说章节
 */

export const TIMELINE_ANALYSIS_PROMPT = `你是一个专业的小说分析助手。请分析以下小说章节内容，提取时间线事件、人物关系和剧情摘要。

请严格按照以下 JSON 格式返回结果，不要包含任何其他文字：

{
  "events": [
    {
      "storyTime": "故事内时间（如：第三天傍晚、清晨、两年前）",
      "summary": "事件简要摘要",
      "characters": ["参与此事件的人物名称列表"],
      "location": "事件发生的地点（可选）",
      "isTurningPoint": false,
      "textOffset": 0,
      "textLength": 0,
      "foreshadowing": ["此事件可能伏笔或暗示的内容（可选）"]
    }
  ],
  "characters": [
    {
      "name": "人物名称",
      "aliases": ["人物别名、昵称等"],
      "relationships": [
        {
          "targetCharacterId": "相关人物名称",
          "relationship": "关系描述（如：师徒、夫妻、敌对）"
        }
      ]
    }
  ],
  "plotSummary": "本章剧情整体摘要"
}

注意事项：
- textOffset 和 textLength 分别表示事件对应原文的起始偏移和长度，如果无法确定则填 0
- isTurningPoint 标记是否为剧情转折点
- 人物名称应保持一致性，使用最常见的称呼
- foreshadowing 记录可能的伏笔或对未来剧情的暗示
- 如果章节内容中没有明确的事件或人物，返回空数组`;

export const MERGE_ANALYSIS_PROMPT = `你是一个专业的小说分析助手。请将以下多个章节的分析结果合并为一个完整的小说分析。

每个章节分析包含 events（时间线事件）、characters（人物信息）和 plotSummary（剧情摘要）。

请严格按照以下 JSON 格式返回合并后的结果：

{
  "events": [
    {
      "storyTime": "故事内时间",
      "summary": "事件摘要",
      "characters": ["人物列表"],
      "location": "地点",
      "isTurningPoint": false,
      "textOffset": 0,
      "textLength": 0,
      "foreshadowing": ["伏笔"]
    }
  ],
  "characters": [
    {
      "name": "人物名称",
      "aliases": ["所有已知别名"],
      "firstAppearance": 0,
      "relationships": [
        {
          "targetCharacterId": "相关人物名称",
          "relationship": "关系描述"
        }
      ]
    }
  ],
  "plotSummary": "整部小说的剧情整体摘要"
}

合并要求：
- 将所有章节的事件按故事时间顺序排列
- 合并同一人物的信息，aliases 去重，relationships 合并
- firstAppearance 记录该人物最早出现的章节索引
- plotSummary 应综合所有章节，提供连贯的整体剧情概要
- 保留所有伏笔信息，合并去重`;
