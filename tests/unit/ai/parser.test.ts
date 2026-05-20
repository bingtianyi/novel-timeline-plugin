import { describe, it, expect } from 'vitest';
import { AIResponseParser } from '../../../src/ai/parser';

describe('AIResponseParser', () => {
  const parser = new AIResponseParser();

  describe('parseTimelineResponse', () => {
    it('解析有效 JSON 响应', () => {
      const response = JSON.stringify({
        events: [
          {
            storyTime: '清晨',
            summary: '主角醒来',
            characters: ['张三'],
            location: '卧室',
            isTurningPoint: false,
            textOffset: 100,
            textLength: 50,
            foreshadowing: ['暗示危险将至'],
          },
        ],
        characters: [
          {
            name: '张三',
            aliases: ['小张'],
            relationships: [
              { targetCharacterId: '李四', relationship: '朋友' },
            ],
          },
        ],
        plotSummary: '第一章剧情摘要',
      });

      const result = parser.parseTimelineResponse(response, 0);

      expect(result.events).toHaveLength(1);
      expect(result.events[0].storyTime).toBe('清晨');
      expect(result.events[0].summary).toBe('主角醒来');
      expect(result.events[0].characters).toEqual(['张三']);
      expect(result.events[0].location).toBe('卧室');
      expect(result.events[0].isTurningPoint).toBe(false);
      expect(result.events[0].textOffset).toBe(100);
      expect(result.events[0].textLength).toBe(50);
      expect(result.events[0].foreshadowing).toEqual(['暗示危险将至']);
      expect(result.events[0].chapterIndex).toBe(0);
      expect(result.events[0].id).toBeTruthy();

      expect(result.characters).toHaveLength(1);
      expect(result.characters[0].name).toBe('张三');
      expect(result.characters[0].aliases).toEqual(['小张']);
      expect(result.characters[0].firstAppearance).toBe(0);
      expect(result.characters[0].id).toBeTruthy();

      expect(result.plotSummary).toBe('第一章剧情摘要');
    });

    it('处理无效 JSON 抛错', () => {
      expect(() => parser.parseTimelineResponse('not valid json', 0)).toThrow();
    });

    it('处理空 events 数组', () => {
      const response = JSON.stringify({
        events: [],
        characters: [],
        plotSummary: '本章无事件',
      });

      const result = parser.parseTimelineResponse(response, 2);

      expect(result.events).toHaveLength(0);
      expect(result.characters).toHaveLength(0);
      expect(result.plotSummary).toBe('本章无事件');
    });

    it('解析 markdown code block 包裹的 JSON', () => {
      const response = '```json\n' +
        JSON.stringify({
          events: [
            {
              storyTime: '傍晚',
              summary: '大战开始',
              characters: ['张三', '李四'],
              isTurningPoint: true,
              textOffset: 0,
              textLength: 0,
            },
          ],
          characters: [
            {
              name: '张三',
              aliases: [],
              relationships: [],
            },
          ],
          plotSummary: '大战摘要',
        }, null, 2) +
        '\n```';

      const result = parser.parseTimelineResponse(response, 1);

      expect(result.events).toHaveLength(1);
      expect(result.events[0].storyTime).toBe('傍晚');
      expect(result.events[0].isTurningPoint).toBe(true);
      expect(result.events[0].chapterIndex).toBe(1);
      expect(result.characters).toHaveLength(1);
      expect(result.plotSummary).toBe('大战摘要');
    });
  });

  describe('mergeAnalyses', () => {
    it('合并多个分析结果', () => {
      const analyses = [
        {
          events: [
            {
              id: 'e1',
              chapterIndex: 0,
              chapterTitle: '第一章',
              storyTime: '第一天',
              summary: '事件1',
              characters: ['张三'],
              isTurningPoint: false,
              textOffset: 0,
              textLength: 0,
            },
          ],
          characters: [
            {
              id: 'c1',
              name: '张三',
              aliases: ['小张'],
              firstAppearance: 0,
              relationships: [],
            },
          ],
          plotSummary: '摘要1',
        },
        {
          events: [
            {
              id: 'e2',
              chapterIndex: 1,
              chapterTitle: '第二章',
              storyTime: '第二天',
              summary: '事件2',
              characters: ['李四'],
              isTurningPoint: false,
              textOffset: 0,
              textLength: 0,
            },
          ],
          characters: [
            {
              id: 'c2',
              name: '张三',
              aliases: ['老张'],
              firstAppearance: 1,
              relationships: [
                { targetCharacterId: 'c3', relationship: '朋友' },
              ],
            },
            {
              id: 'c3',
              name: '李四',
              aliases: [],
              firstAppearance: 1,
              relationships: [],
            },
          ],
          plotSummary: '摘要2',
        },
      ];

      const result = parser.mergeAnalyses(analyses);

      expect(result.events).toHaveLength(2);
      expect(result.events[0].chapterIndex).toBe(0);
      expect(result.events[1].chapterIndex).toBe(1);

      // 张三应被合并
      const zhang = result.characters.find((c) => c.name === '张三');
      expect(zhang).toBeTruthy();
      expect(zhang!.aliases).toContain('小张');
      expect(zhang!.aliases).toContain('老张');
      expect(zhang!.firstAppearance).toBe(0); // 取最早出现

      expect(result.characters).toHaveLength(2);
      expect(result.plotSummary).toContain('摘要1');
      expect(result.plotSummary).toContain('摘要2');
    });

    it('空分析数组返回空结果', () => {
      const result = parser.mergeAnalyses([]);
      expect(result.events).toHaveLength(0);
      expect(result.characters).toHaveLength(0);
      expect(result.plotSummary).toBe('');
    });
  });
});
