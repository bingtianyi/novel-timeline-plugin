import { describe, it, expect } from 'vitest';
import { TimelineRenderer } from '../../../src/visualization/timeline';
import type { TimelineEvent } from '../../../src/shared/types';

function createMockEvent(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: 'evt-1',
    chapterIndex: 0,
    chapterTitle: 'Chapter 1',
    storyTime: '第一天',
    summary: '主角登场',
    characters: ['张三'],
    isTurningPoint: false,
    textOffset: 0,
    textLength: 100,
    ...overrides,
  };
}

describe('TimelineRenderer', () => {
  describe('eventsToItems', () => {
    it('should correctly convert events to vis-timeline items', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [createMockEvent()];
      const items = renderer.eventsToItems(events);

      expect(items).toHaveLength(1);
      expect(items[0].id).toBe('evt-1');
      expect(items[0].content).toContain('第一天');
      expect(items[0].content).toContain('主角登场');
      expect(items[0].content).toContain('张三');
    });

    it('should assign group based on chapterIndex', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [
        createMockEvent({ id: 'evt-1', chapterIndex: 0 }),
        createMockEvent({ id: 'evt-2', chapterIndex: 3 }),
        createMockEvent({ id: 'evt-3', chapterIndex: 1 }),
      ];
      const items = renderer.eventsToItems(events);

      expect(items[0].group).toBe(0);
      expect(items[1].group).toBe(3);
      expect(items[2].group).toBe(1);
    });

    it('should set className to turning-point for turning point events', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [createMockEvent({ isTurningPoint: true })];
      const items = renderer.eventsToItems(events);

      expect(items[0].className).toBe('turning-point');
    });

    it('should set className to normal-event for non-turning-point events', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [createMockEvent({ isTurningPoint: false })];
      const items = renderer.eventsToItems(events);

      expect(items[0].className).toBe('normal-event');
    });

    it('should not include turning-point class for normal events', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [createMockEvent({ isTurningPoint: false })];
      const items = renderer.eventsToItems(events);

      expect(items[0].className).not.toContain('turning-point');
    });

    it('should use chapterIndex to compute start date', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [
        createMockEvent({ id: 'evt-1', chapterIndex: 0 }),
        createMockEvent({ id: 'evt-2', chapterIndex: 5 }),
      ];
      const items = renderer.eventsToItems(events);

      expect(items[0].start).toEqual(new Date(2024, 0, 1));
      expect(items[1].start).toEqual(new Date(2024, 0, 6));
    });

    it('should format content with storyTime, summary, and characters', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [
        createMockEvent({
          storyTime: '第三天',
          summary: '大战爆发',
          characters: ['李四', '王五'],
        }),
      ];
      const items = renderer.eventsToItems(events);

      expect(items[0].content).toBe('第三天 - 大战爆发 [李四, 王五]');
    });

    it('should handle empty characters array', () => {
      const container = document.createElement('div');
      const renderer = new TimelineRenderer(container);

      const events = [createMockEvent({ characters: [] })];
      const items = renderer.eventsToItems(events);

      expect(items[0].content).toBe('第一天 - 主角登场');
      expect(items[0].content).not.toContain('[');
    });
  });
});
