/**
 * 内容脚本覆盖层 UI
 * 在小说页面上渲染分析面板，包含时间线和摘要
 */

import { ContentExtractor } from './extractor';
import { ChapterParser } from './chapter-parser';
import { PositionMapper } from './position-mapper';
import { TimelineRenderer } from '../visualization/timeline';
import { SummaryPanel } from '../visualization/summary-panel';
import type { NovelAnalysis, MessageType, TimelineEvent } from '../shared/types';
import { log } from '../shared/logger';

export class ContentOverlay {
  private extractor: ContentExtractor;
  private chapterParser: ChapterParser;
  private positionMapper: PositionMapper | null = null;
  private timelineRenderer: TimelineRenderer | null = null;
  private summaryPanel: SummaryPanel | null = null;
  private cachedAnalysis: NovelAnalysis | null = null;

  private panel: HTMLElement | null = null;
  private loadingEl: HTMLElement | null = null;
  private timelineContainer: HTMLElement | null = null;
  private summaryContainer: HTMLElement | null = null;

  constructor() {
    this.extractor = new ContentExtractor();
    this.chapterParser = new ChapterParser();
    this.createDebugPanel();
    this.setupMessageListener();
  }

  /**
   * 监听来自 popup/background 的消息
   */
  private setupMessageListener(): void {
    log('ContentOverlay', '消息监听器已注册');
    chrome.runtime.onMessage.addListener(
      (message: MessageType, _sender, sendResponse) => {
        log('ContentOverlay', `收到消息: ${message.type}`);
        switch (message.type) {
          case 'EXTRACT_CONTENT': {
            const selectors = this.extractor.getSelectors(message.payload.url);
            const result = this.extractor.extractFromDOM(selectors);
            log('ContentOverlay', `提取内容: ${result ? '成功' : '失败'}`);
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
          case 'ANALYSIS_COMPLETE': {
            log('ContentOverlay', `收到分析结果: ${message.payload.analysis?.events?.length ?? 0} 个事件`);
            this.cachedAnalysis = message.payload.analysis;
            this.renderAnalysis(message.payload.analysis);
            sendResponse({ success: true });
            break;
          }
        }
      },
    );
  }

  /**
   * 创建调试面板
   */
  private createDebugPanel(): void {
    if (document.getElementById('novel-timeline-debug')) return;
    const debug = document.createElement('div');
    debug.id = 'novel-timeline-debug';
    debug.style.cssText = 'position:fixed;bottom:0;left:0;width:100%;height:150px;background:#1e1e1e;color:#0f0;font-size:11px;font-family:monospace;overflow-y:auto;z-index:2147483646;padding:8px;box-sizing:border-box;';
    const title = document.createElement('div');
    title.style.cssText = 'color:#ff0;font-weight:bold;margin-bottom:4px;';
    title.textContent = '=== Novel Timeline Debug Log ===';
    debug.appendChild(title);
    document.body.appendChild(debug);
    log('ContentOverlay', '调试面板已创建');
  }

  /**
   * 注入面板样式到页面
   */
  private injectStyles(): void {
    if (document.getElementById('novel-timeline-styles')) return;
    const style = document.createElement('style');
    style.id = 'novel-timeline-styles';
    style.textContent = `
      #novel-timeline-panel{position:fixed;top:0;right:0;width:450px;height:100vh;background:#fff;box-shadow:-2px 0 12px rgba(0,0,0,.15);z-index:2147483647;display:flex;flex-direction:column;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;font-size:14px;color:#333}
      .nl-panel-header{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:#fff;flex-shrink:0}
      .nl-panel-title{font-size:16px;font-weight:600;letter-spacing:.5px}
      .nl-close-btn{background:none;border:none;color:#fff;font-size:24px;cursor:pointer;line-height:1;padding:0 4px;opacity:.8;transition:opacity .2s}
      .nl-close-btn:hover{opacity:1}
      .nl-panel-body{flex:1;overflow-y:auto;padding:16px}
      .nl-loading{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:60px 0;color:#666;gap:16px}
      .nl-spinner{width:36px;height:36px;border:3px solid #e0e0e0;border-top-color:#667eea;border-radius:50%;animation:nl-spin .8s linear infinite}
      @keyframes nl-spin{to{transform:rotate(360deg)}}
      .nl-timeline-container{margin-bottom:24px}
      .nl-timeline-container .vis-timeline{border:none;font-family:inherit}
      .nl-timeline-container .vis-item{border-radius:4px;font-size:12px;line-height:1.4}
      .nl-timeline-container .vis-item.turning-point{background-color:#f39c12;border-color:#e67e22;color:#fff}
      .nl-timeline-container .vis-item.normal-event{background-color:#3498db;border-color:#2980b9;color:#fff}
      .nl-timeline-container .vis-item.vis-selected{background-color:#764ba2;border-color:#667eea;color:#fff}
      .nl-summary-container h2{font-size:18px;margin:0 0 12px;color:#333}
      .nl-summary-container .plot-summary{color:#555;line-height:1.6;margin-bottom:20px}
      .nl-summary-container h3{font-size:15px;color:#764ba2;border-bottom:2px solid #764ba2;padding-bottom:6px;margin:18px 0 10px}
      .nl-summary-container .character-item,.nl-summary-container .turning-point-item{background:#f5f5f5;border-radius:6px;padding:10px 14px;margin-bottom:8px;font-size:13px;color:#444}
      .nl-summary-container ul{list-style:none;padding:0;margin:0}
      .nl-highlight{background-color:rgba(255,235,59,.4);border-radius:2px;transition:background-color .3s}
      .nl-highlight-active{background-color:rgba(255,152,0,.6);animation:nl-pulse 1.5s ease-in-out infinite}
      @keyframes nl-pulse{0%,100%{background-color:rgba(255,152,0,.6)}50%{background-color:rgba(255,152,0,.25)}}
    `;
    document.head.appendChild(style);
  }

  /**
   * 创建面板 DOM 结构（复用已有面板）
   */
  private createPanel(): void {
    // 注入样式
    this.injectStyles();

    // 检查是否已存在面板
    const existing = document.getElementById('novel-timeline-panel');
    if (existing) {
      this.panel = existing;
      this.loadingEl = existing.querySelector('.nl-loading');
      this.timelineContainer = existing.querySelector('.nl-timeline-container');
      this.summaryContainer = existing.querySelector('.nl-summary-container');
      return;
    }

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
      // 如果有缓存的分析结果，渲染它
      if (this.cachedAnalysis) {
        this.renderAnalysis(this.cachedAnalysis);
      }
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
    log('ContentOverlay', `renderAnalysis 开始, 事件数: ${analysis.events?.length ?? 0}`);
    this.show();
    this.hideLoading();

    // 确保面板已创建
    if (!this.panel) {
      log('ContentOverlay', '面板未创建, 调用 createPanel');
      this.createPanel();
    }

    // 如果面板已存在但渲染器未初始化（内容脚本重新注入时发生），补初始化
    if (!this.timelineRenderer && this.timelineContainer) {
      log('ContentOverlay', '补初始化 timelineRenderer');
      this.timelineRenderer = new TimelineRenderer(this.timelineContainer);
      this.timelineRenderer.onClick((event) => {
        if (event.domSelector !== undefined && event.textOffset !== undefined) {
          this.jumpToPosition(event.domSelector, event.textOffset);
        }
      });
    }
    if (!this.summaryPanel && this.summaryContainer) {
      log('ContentOverlay', '补初始化 summaryPanel');
      this.summaryPanel = new SummaryPanel(this.summaryContainer);
    }

    log('ContentOverlay', `timelineRenderer: ${!!this.timelineRenderer}, summaryPanel: ${!!this.summaryPanel}`);

    // 构建 PositionMapper 用于文本位置映射和高亮
    const contentEl = document.querySelector(
      this.extractor.getSelectors(window.location.href).content,
    );
    if (contentEl) {
      this.positionMapper = new PositionMapper(contentEl);
    }

    // 渲染时间线
    if (this.timelineRenderer) {
      log('ContentOverlay', '调用 timelineRenderer.render');
      try {
        // 检查容器尺寸
        if (this.timelineContainer) {
          const rect = this.timelineContainer.getBoundingClientRect();
          log('ContentOverlay', `timelineContainer 尺寸: ${rect.width}x${rect.height}, display=${this.timelineContainer.style.display}`);
        }
        this.timelineRenderer.render(analysis.events);
        log('ContentOverlay', '时间线渲染完成');

        // 检查 vis-timeline 是否创建了 DOM
        if (this.timelineContainer) {
          const visTimeline = this.timelineContainer.querySelector('.vis-timeline');
          const visItems = this.timelineContainer.querySelectorAll('.vis-item');
          log('ContentOverlay', `vis-timeline DOM: ${!!visTimeline}, vis-items: ${visItems.length}`);

          // 如果 vis-timeline 没有渲染出项目，显示备用事件列表
          if (visItems.length === 0 && analysis.events.length > 0) {
            log('ContentOverlay', 'vis-timeline 无项目, 显示备用列表');
            this.renderFallbackEventList(analysis.events);
          }
        }
      } catch (err) {
        log('ContentOverlay', `时间线渲染异常: ${err instanceof Error ? err.message : String(err)}`);
      }
    } else {
      log('ContentOverlay', 'timelineRenderer 为空!');
    }

    // 渲染摘要
    if (this.summaryPanel) {
      this.summaryPanel.render(analysis);
      log('ContentOverlay', '摘要渲染完成');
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

  /**
   * 备用事件列表渲染（当 vis-timeline 渲染失败时使用）
   */
  private renderFallbackEventList(events: TimelineEvent[]): void {
    if (!this.timelineContainer) return;
    this.timelineContainer.innerHTML = '';

    const list = document.createElement('div');
    list.style.cssText = 'padding:8px;';

    for (const event of events) {
      const item = document.createElement('div');
      item.style.cssText = `padding:10px 12px;margin-bottom:8px;border-radius:6px;border-left:4px solid ${event.isTurningPoint ? '#f39c12' : '#3498db'};background:#f8f9fa;cursor:pointer;font-size:13px;`;

      const time = document.createElement('div');
      time.style.cssText = 'font-weight:600;color:#333;margin-bottom:4px;';
      time.textContent = `${event.storyTime}`;

      const summary = document.createElement('div');
      summary.style.cssText = 'color:#555;line-height:1.4;';
      summary.textContent = event.summary;

      if (event.characters.length > 0) {
        const chars = document.createElement('div');
        chars.style.cssText = 'color:#888;font-size:12px;margin-top:4px;';
        chars.textContent = `人物: ${event.characters.join(', ')}`;
        item.appendChild(time);
        item.appendChild(summary);
        item.appendChild(chars);
      } else {
        item.appendChild(time);
        item.appendChild(summary);
      }

      item.addEventListener('click', () => {
        if (event.domSelector !== undefined && event.textOffset !== undefined) {
          this.jumpToPosition(event.domSelector, event.textOffset);
        }
      });

      list.appendChild(item);
    }

    this.timelineContainer.appendChild(list);
  }
}
