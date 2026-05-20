/**
 * Novel Timeline Plugin - Background Service Worker
 *
 * 负责扩展生命周期管理、消息路由和分析任务调度。
 * 作为 content script / popup / side panel 之间的协调中枢。
 */

import { AIClient } from '../ai/client';
import { NovelDatabase } from '../storage/db';
import { ChapterParser } from '../content/chapter-parser';
import type { MessageType, Chapter, NovelAnalysis } from '../shared/types';
import { generateId } from '../shared/utils';
import { STORAGE_KEYS } from '../shared/constants';

function bgLog(msg: string, data?: unknown): void {
  console.log(`[NovelTimeline][BG] ${msg}`, data ?? '');
}

// ---------------------------------------------------------------------------
// 单例：数据库连接（Service Worker 全局生命周期内共享）
// ---------------------------------------------------------------------------

const db = new NovelDatabase();

// ---------------------------------------------------------------------------
// 初始化：安装 / 更新时连接数据库并配置 Side Panel 行为
// ---------------------------------------------------------------------------

chrome.runtime.onInstalled.addListener(async () => {
  await db.connect();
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
    // 向所有连接的端口广播进度（popup、side panel、content script）
    const progressMsg: MessageType = {
      type: 'ANALYSIS_PROGRESS',
      payload: { completed, total },
    };
    chrome.runtime.sendMessage(progressMsg).catch(() => {});
    if (tabId !== undefined) {
      chrome.tabs.sendMessage(tabId, progressMsg).catch(() => {});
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
      case 'EXTRACT_CONTENT': {
        const targetTabId = message.payload.tabId;
        bgLog('收到 EXTRACT_CONTENT', { tabId: targetTabId });
        if (!targetTabId) {
          sendResponse({ error: '未指定标签页' });
          return false;
        }

        // 先注入 content script
        const manifestData = chrome.runtime.getManifest();
        const contentScripts = manifestData.content_scripts?.[0]?.js ?? [];
        bgLog('Content scripts:', contentScripts);

        if (contentScripts.length > 0) {
          chrome.scripting.executeScript(
            { target: { tabId: targetTabId }, files: contentScripts },
            () => {
              bgLog('Content script 注入完成');
              // 等待 content script 初始化后发送消息
              setTimeout(() => {
                bgLog('发送 EXTRACT_CONTENT 到 content script');
                chrome.tabs.sendMessage(
                  targetTabId,
                  { type: 'EXTRACT_CONTENT', payload: { url: message.payload.url } },
                  (resp) => {
                    if (chrome.runtime.lastError) {
                      bgLog('EXTRACT_CONTENT 失败:', chrome.runtime.lastError.message);
                      sendResponse({ error: chrome.runtime.lastError.message });
                    } else {
                      bgLog('EXTRACT_CONTENT 成功:', resp);
                      sendResponse(resp);
                    }
                  },
                );
              }, 300);
            },
          );
        } else {
          sendResponse({ error: '未找到 content script' });
        }
        return true;
      }

      case 'ANALYZE_NOVEL': {
        const { content, url } = message.payload;
        bgLog('收到 ANALYZE_NOVEL', { contentLength: content?.length, url });

        // 从 storage 读取 API Key
        chrome.storage.local.get(STORAGE_KEYS.API_KEY, (result: Record<string, string>) => {
          const apiKey = result[STORAGE_KEYS.API_KEY];
          bgLog('API Key:', apiKey ? `${apiKey.slice(0, 8)}...` : '未设置');
          if (!apiKey) {
            sendResponse({ error: '请先保存 API Key' });
            return;
          }

          // 解析章节
          const parser = new ChapterParser();
          const chapters = parser.parseChapters(content);

          handleAnalyzeNovel(chapters, apiKey, tabId)
          .then(sendResponse)
          .catch((error: unknown) => {
            console.error('[NovelTimeline] 分析失败:', error);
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

      case 'TOGGLE_PANEL': {
        const targetTabId = message.payload?.tabId ?? sender.tab?.id ?? tabId;
        bgLog('收到 TOGGLE_PANEL', { tabId: targetTabId });
        if (targetTabId) {
          // 从 manifest 动态获取 content script 路径
          const manifestData = chrome.runtime.getManifest();
          const contentScripts = manifestData.content_scripts?.[0]?.js ?? [];
          if (contentScripts.length > 0) {
            chrome.scripting.executeScript(
              {
                target: { tabId: targetTabId },
                files: contentScripts,
              },
              () => {
                // 切换面板
                chrome.tabs.sendMessage(targetTabId, { type: 'TOGGLE_PANEL' }, () => {
                  // 注入后发送最新的分析结果
                  db.listNovels().then((novels) => {
                    if (novels.length > 0) {
                      const latest = novels[novels.length - 1];
                      db.getNovel(latest.id).then((analysis) => {
                        if (analysis) {
                          const completeMsg: MessageType = {
                            type: 'ANALYSIS_COMPLETE',
                            payload: { analysis },
                          };
                          chrome.tabs.sendMessage(targetTabId, completeMsg).catch(() => {});
                        }
                      });
                    }
                  });
                  if (chrome.runtime.lastError) {
                    sendResponse({ error: chrome.runtime.lastError.message });
                  } else {
                    sendResponse({ success: true });
                  }
                });
              },
            );
          } else {
            sendResponse({ error: '未找到 content script' });
          }
        } else {
          sendResponse({ error: '无法获取当前标签页' });
        }
        return true;
      }

      default:
        // 未识别的消息类型，不做处理
        return false;
    }
  }
);
