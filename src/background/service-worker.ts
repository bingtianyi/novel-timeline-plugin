/**
 * Novel Timeline Plugin - Background Service Worker
 *
 * 负责扩展生命周期管理、消息路由和分析任务调度。
 * 作为 content script / popup / side panel 之间的协调中枢。
 */

import { AIClient } from '../ai/client';
import { NovelDatabase } from '../storage/db';
import type { MessageType, Chapter, NovelAnalysis } from '../shared/types';
import { generateId } from '../shared/utils';

// ---------------------------------------------------------------------------
// 单例：数据库连接（Service Worker 全局生命周期内共享）
// ---------------------------------------------------------------------------

const db = new NovelDatabase();

// ---------------------------------------------------------------------------
// 初始化：安装 / 更新时连接数据库并配置 Side Panel 行为
// ---------------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(async () => {
  await db.connect();
  await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// ---------------------------------------------------------------------------
// 消息处理
// ---------------------------------------------------------------------------

/**
 * 处理 ANALYZE_NOVEL 消息
 *
 * 流程：
 * 1. 创建 AIClient → 逐章调用 Claude API 分析
 * 2. 每完成一章通过 chrome.tabs.sendMessage 回传进度
 * 3. 分析结束后组装 NovelAnalysis 并写入 IndexedDB
 * 4. 通过 chrome.tabs.sendMessage 发送 ANALYSIS_COMPLETE
 */
async function handleAnalyzeNovel(
  chapters: Chapter[],
  apiKey: string,
  tabId: number | undefined
): Promise<{ analysis: NovelAnalysis }> {
  const client = new AIClient(apiKey);

  const parsed = await client.analyzeNovel(chapters, (completed, total) => {
    if (tabId !== undefined) {
      const progressMsg: MessageType = {
        type: 'ANALYSIS_PROGRESS',
        payload: { completed, total },
      };
      chrome.tabs.sendMessage(tabId, progressMsg).catch(() => {
        // Tab 可能已关闭，静默忽略
      });
    }
  });

  const analysis: NovelAnalysis = {
    id: generateId(),
    novelTitle: '',
    url: '',
    analyzedAt: new Date().toISOString(),
    chapters,
    events: parsed.events,
    characters: parsed.characters,
    plotSummary: parsed.plotSummary,
  };

  await db.saveNovel(analysis);

  if (tabId !== undefined) {
    const completeMsg: MessageType = {
      type: 'ANALYSIS_COMPLETE',
      payload: { analysis },
    };
    chrome.tabs.sendMessage(tabId, completeMsg).catch(() => {
      // Tab 可能已关闭，静默忽略
    });
  }

  return { analysis };
}

/**
 * 处理 GET_ANALYSIS 消息
 *
 * 根据 novelId 从 IndexedDB 查询并返回已保存的分析结果。
 */
async function handleGetAnalysis(
  novelId: string
): Promise<{ analysis: NovelAnalysis | null }> {
  const analysis = await db.getNovel(novelId);
  return { analysis };
}

// ---------------------------------------------------------------------------
// 消息监听器
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener(
  (
    message: MessageType,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void
  ): boolean => {
    const tabId = sender.tab?.id;

    switch (message.type) {
      case 'ANALYZE_NOVEL': {
        const { chapters, apiKey } = message.payload;
        handleAnalyzeNovel(chapters, apiKey, tabId)
          .then(sendResponse)
          .catch((error: unknown) => {
            const errorMsg: MessageType = {
              type: 'ERROR',
              payload: {
                message:
                  error instanceof Error
                    ? error.message
                    : '分析过程中发生未知错误',
              },
            };
            if (tabId !== undefined) {
              chrome.tabs.sendMessage(tabId, errorMsg).catch(() => {});
            }
            sendResponse({ error: errorMsg.payload.message });
          });
        // 返回 true 表示异步发送 sendResponse
        return true;
      }

      case 'GET_ANALYSIS': {
        const { novelId } = message.payload;
        handleGetAnalysis(novelId)
          .then(sendResponse)
          .catch((error: unknown) => {
            sendResponse({
              analysis: null,
              error:
                error instanceof Error
                  ? error.message
                  : '查询分析结果时发生未知错误',
            });
          });
        return true;
      }

      default:
        // 未识别的消息类型，不做处理
        return false;
    }
  }
);
