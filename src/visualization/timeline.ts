/**
 * 时间线可视化组件
 * 使用 vis-timeline 渲染小说事件时间线
 */

import { Timeline } from 'vis-timeline';
import 'vis-timeline/styles/vis-timeline-graph2d.min.css';
import type { TimelineEvent } from '../shared/types';

export interface TimelineClickEvent {
  eventId: string;
  domSelector?: string;
  textOffset?: number;
}

export interface TimelineItem {
  id: string;
  content: string;
  start: Date;
  group: number;
  className: string;
}

export interface TimelineGroup {
  id: number;
  content: string;
}

export class TimelineRenderer {
  private container: HTMLElement;
  private timeline: Timeline | null = null;
  private clickCallback: ((event: TimelineClickEvent) => void) | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  /**
   * 将 TimelineEvent 转换为 vis-timeline 的 TimelineItem 格式
   */
  eventsToItems(events: TimelineEvent[]): TimelineItem[] {
    return events.map((event) => {
      const charactersStr =
        event.characters.length > 0 ? ` [${event.characters.join(', ')}]` : '';

      return {
        id: event.id,
        content: `${event.storyTime} - ${event.summary}${charactersStr}`,
        start: new Date(2024, 0, 1 + event.chapterIndex),
        group: event.chapterIndex,
        className: event.isTurningPoint ? 'turning-point' : 'normal-event',
      };
    });
  }

  /**
   * 渲染时间线
   */
  render(events: TimelineEvent[]): void {
    // 销毁旧实例
    if (this.timeline) {
      this.timeline.destroy();
      this.timeline = null;
    }

    const items = this.eventsToItems(events);

    // 按 chapterIndex 去重生成 groups
    const chapterIndices = [...new Set(events.map((e) => e.chapterIndex))].sort(
      (a, b) => a - b,
    );

    const groups: TimelineGroup[] = chapterIndices.map((index) => {
      const chapterEvent = events.find((e) => e.chapterIndex === index);
      return {
        id: index,
        content: chapterEvent?.chapterTitle ?? `Chapter ${index}`,
      };
    });

    // 确保容器有最小高度
    if (this.container.clientHeight < 100) {
      this.container.style.minHeight = '300px';
    }

    const options = {
      stack: true,
      showCurrentTime: false,
      orientation: 'top',
      margin: { item: 10 },
    };

    console.log('[NovelTimeline] vis-timeline items:', items.length, 'groups:', groups.length);
    this.timeline = new Timeline(this.container, items, groups, options);

    // 注册点击事件
    this.timeline.on('select', (properties: { items: string[] }) => {
      if (properties.items.length > 0 && this.clickCallback) {
        const selectedId = properties.items[0];
        const event = events.find((e) => e.id === selectedId);
        if (event) {
          this.clickCallback({
            eventId: event.id,
            domSelector: event.domSelector,
            textOffset: event.textOffset,
          });
        }
      }
    });
  }

  /**
   * 注册点击回调
   */
  onClick(callback: (event: TimelineClickEvent) => void): void {
    this.clickCallback = callback;
  }

  /**
   * 销毁时间线实例
   */
  destroy(): void {
    if (this.timeline) {
      this.timeline.destroy();
      this.timeline = null;
    }
    this.clickCallback = null;
  }
}
