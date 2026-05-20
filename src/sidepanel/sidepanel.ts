/**
 * Side Panel 入口
 * 初始化时间线和摘要面板，监听分析结果消息
 */

import { TimelineRenderer } from '../visualization/timeline';
import { SummaryPanel } from '../visualization/summary-panel';
import type { NovelAnalysis, MessageType } from '../shared/types';

const timelineView = document.getElementById('timeline-view')!;
const summaryView = document.getElementById('summary-view')!;
const loadingEl = document.getElementById('loading')!;
const progressText = document.getElementById('progress-text')!;
const zoomInBtn = document.getElementById('zoom-in')!;
const zoomOutBtn = document.getElementById('zoom-out')!;
const fitAllBtn = document.getElementById('fit-all')!;

const timelineRenderer = new TimelineRenderer(timelineView);
const summaryPanel = new SummaryPanel(summaryView);

/** 显示 loading，隐藏内容 */
function showLoading(): void {
  loadingEl.style.display = 'flex';
  timelineView.style.display = 'none';
  summaryView.style.display = 'none';
}

/** 隐藏 loading，显示内容 */
function hideLoading(): void {
  loadingEl.style.display = 'none';
  timelineView.style.display = '';
  summaryView.style.display = '';
}

/** 渲染分析结果 */
function renderAnalysis(analysis: NovelAnalysis): void {
  timelineRenderer.render(analysis.events);
  summaryPanel.render(analysis);
  hideLoading();
}

/** 处理来自 background/content 的消息 */
function handleMessage(message: MessageType): void {
  switch (message.type) {
    case 'ANALYSIS_COMPLETE':
      renderAnalysis(message.payload.analysis);
      break;
    case 'ANALYSIS_PROGRESS':
      progressText.textContent = `进度: ${message.payload.completed} / ${message.payload.total} 章`;
      break;
    case 'ERROR':
      hideLoading();
      timelineView.innerHTML = `<p style="color:#ef4444;padding:12px;">错误: ${message.payload.message}</p>`;
      break;
  }
}

chrome.runtime.onMessage.addListener(handleMessage);

// --- 缩放按钮事件 ---

zoomInBtn.addEventListener('click', () => {
  // vis-timeline 缩放：缩小时间范围 = 放大
  const timeline = (timelineRenderer as unknown as { timeline: { zoomIn: (factor: number) => void } | null }).timeline;
  timeline?.zoomIn(0.3);
});

zoomOutBtn.addEventListener('click', () => {
  const timeline = (timelineRenderer as unknown as { timeline: { zoomOut: (factor: number) => void } | null }).timeline;
  timeline?.zoomOut(0.3);
});

fitAllBtn.addEventListener('click', () => {
  const timeline = (timelineRenderer as unknown as { timeline: { fit: () => void } | null }).timeline;
  timeline?.fit();
});

// 初始化时显示 loading
showLoading();
