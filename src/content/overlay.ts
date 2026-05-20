/**
 * 内容脚本覆盖层 UI
 * 在小说页面上渲染分析面板，包含时间线和摘要
 */

import { ContentExtractor } from './extractor';
import { ChapterParser } from './chapter-parser';
import { PositionMapper } from './position-mapper';
import { TimelineRenderer } from '../visualization/timeline';
import { SummaryPanel } from '../visualization/summary-panel';
import type { NovelAnalysis, MessageType } from '../shared/types';

export class ContentOverlay {
  private extractor: ContentExtractor;
  private chapterParser: ChapterParser;
  private positionMapper: PositionMapper | null = null;
  private timelineRenderer: TimelineRenderer | null = null;
  private summaryPanel: SummaryPanel | null = null;

  private panel: HTMLElement | null = null;
  private loadingEl: HTMLElement | null = null;
  private timelineContainer: HTMLElement | null = null;
  private summaryContainer: HTMLElement | null = null;

  constructor() {
    this.extractor = new ContentExtractor();
    this.chapterParser = new ChapterParser();
    this.setupMessageListener();
  }

  /**
   * 监听来自 popup/background 的消息
   */
  private setupMessageListener(): void {
    chrome.runtime.onMessage.addListener(
      (message: MessageType, _sender, sendResponse) => {
        switch (message.type) {
          case 'EXTRACT_CONTENT': {
            const selectors = this.extractor.getSelectors(message.payload.url);
            const result = this.extractor.extractFromDOM(selectors);
            sendResponse(result);
            break;
          }
          case 'JUMP_TO_POSITION': {
            const { domSelector, textOffset } = message.payload;
            this.jumpToPosition(domSelector, textOffset);
            sendResponse({ success: true });
            break;
          }
          case 'TOGGLE_PANEL': {
            this.toggle();
            sendResponse({ success: true });
            break;
          }
        }
      },
    );
  }

  /**
   * 创建面板 DOM 结构
   */
  private createPanel(): void {
    const panel = document.createElement('div');
    panel.id = 'novel-timeline-panel';
    panel.style.display = 'none';

    // Header
    const header = document.createElement('div');
    header.className = 'nl-panel-header';

    const title = document.createElement('span');
    title.className = 'nl-panel-title';
    title.textContent = 'Novel Timeline';

    const closeBtn = document.createElement('button');
    closeBtn.className = 'nl-close-btn';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.close());

    header.appendChild(title);
    header.appendChild(closeBtn);

    // Body
    const body = document.createElement('div');
    body.className = 'nl-panel-body';

    // Loading indicator
    const loading = document.createElement('div');
    loading.className = 'nl-loading';
    loading.style.display = 'none';
    loading.innerHTML =
      '<div class="nl-spinner"></div><span>正在分析小说内容...</span>';

    // Timeline container
    const timeline = document.createElement('div');
    timeline.className = 'nl-timeline-container';

    // Summary container
    const summary = document.createElement('div');
    summary.className = 'nl-summary-container';

    body.appendChild(loading);
    body.appendChild(timeline);
    body.appendChild(summary);

    panel.appendChild(header);
    panel.appendChild(body);

    document.body.appendChild(panel);

    this.panel = panel;
    this.loadingEl = loading;
    this.timelineContainer = timeline;
    this.summaryContainer = summary;

    // 初始化子组件
    this.timelineRenderer = new TimelineRenderer(timeline);
    this.summaryPanel = new SummaryPanel(summary);

    // 时间线点击 → 跳转到文本位置
    this.timelineRenderer.onClick((event) => {
      if (event.domSelector !== undefined && event.textOffset !== undefined) {
        this.jumpToPosition(event.domSelector, event.textOffset);
      }
    });
  }

  /**
   * 显示面板
   */
  show(): void {
    if (!this.panel) {
      this.createPanel();
    }
    this.panel!.style.display = 'flex';
  }

  /**
   * 关闭面板
   */
  close(): void {
    if (this.panel) {
      this.panel.style.display = 'none';
    }
  }

  /**
   * 切换面板显示/隐藏
   */
  toggle(): void {
    if (!this.panel || this.panel.style.display === 'none') {
      this.show();
    } else {
      this.close();
    }
  }

  /**
   * 显示 loading 状态
   */
  showLoading(): void {
    this.show();
    if (this.loadingEl) {
      this.loadingEl.style.display = 'flex';
    }
    if (this.timelineContainer) {
      this.timelineContainer.style.display = 'none';
    }
    if (this.summaryContainer) {
      this.summaryContainer.style.display = 'none';
    }
  }

  /**
   * 隐藏 loading 状态
   */
  hideLoading(): void {
    if (this.loadingEl) {
      this.loadingEl.style.display = 'none';
    }
    if (this.timelineContainer) {
      this.timelineContainer.style.display = 'block';
    }
    if (this.summaryContainer) {
      this.summaryContainer.style.display = 'block';
    }
  }

  /**
   * 渲染分析结果
   */
  renderAnalysis(analysis: NovelAnalysis): void {
    this.show();
    this.hideLoading();

    // 构建 PositionMapper 用于文本位置映射和高亮
    const contentEl = document.querySelector(
      this.extractor.getSelectors(window.location.href).content,
    );
    if (contentEl) {
      this.positionMapper = new PositionMapper(contentEl);
    }

    // 渲染时间线
    if (this.timelineRenderer) {
      this.timelineRenderer.render(analysis.events);
    }

    // 渲染摘要
    if (this.summaryPanel) {
      this.summaryPanel.render(analysis);
    }
  }

  /**
   * 跳转到文本位置并高亮
   */
  jumpToPosition(domSelector: string, textOffset: number): void {
    if (!this.positionMapper) {
      // 若未构建 PositionMapper，先尝试从当前页面构建
      const contentEl = document.querySelector(domSelector);
      if (!contentEl) return;
      this.positionMapper = new PositionMapper(contentEl);
    }

    // 清除旧高亮
    this.positionMapper.clearHighlights();

    // 高亮目标文本段（约 100 字符宽度）
    const highlightLength = 100;
    this.positionMapper.highlightRange(
      textOffset,
      textOffset + highlightLength,
    );

    // 滚动到目标元素
    const target = document.querySelector(domSelector);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
}
