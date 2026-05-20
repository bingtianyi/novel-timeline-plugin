import { STORAGE_KEYS } from '../shared/constants';
import { NovelDatabase } from '../storage/db';

const db = new NovelDatabase();

function popupLog(msg: string, data?: unknown): void {
  console.log(`[NovelTimeline][Popup] ${msg}`, data ?? '');
}

/**
 * 从 chrome.storage.local 读取已保存的 API Key
 */
async function loadApiKey(): Promise<string> {
  return new Promise((resolve) => {
    chrome.storage.local.get(STORAGE_KEYS.API_KEY, (result: Record<string, string>) => {
      resolve(result[STORAGE_KEYS.API_KEY] ?? '');
    });
  });
}

/**
 * 保存 API Key 到 chrome.storage.local
 */
async function saveApiKey(key: string): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEYS.API_KEY]: key }, resolve);
  });
}

/**
 * 获取当前活动标签页
 */
async function getCurrentTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

/**
 * 向指定标签页发送消息
 */
function sendMessageToTab(tabId: number, message: unknown): Promise<unknown> {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}

/**
 * 显示临时状态消息
 */
function showStatus(container: HTMLElement, message: string, type: 'success' | 'error'): void {
  const existing = container.querySelector('.status-msg');
  if (existing) {
    existing.remove();
  }

  const el = document.createElement('p');
  el.className = `status-msg ${type}`;
  el.textContent = message;
  container.appendChild(el);

  setTimeout(() => {
    el.remove();
  }, 3000);
}

/**
 * 格式化日期为简短可读形式
 */
function formatDate(isoString: string): string {
  const date = new Date(isoString);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * 渲染已分析的小说列表
 */
async function renderNovelList(): Promise<void> {
  const listEl = document.getElementById('novel-list');
  if (!listEl) return;

  try {
    const novels = await db.listNovels();

    if (novels.length === 0) {
      listEl.innerHTML = '<li class="empty-state">暂无记录</li>';
      return;
    }

    listEl.innerHTML = '';
    for (const novel of novels) {
      const li = document.createElement('li');
      li.className = 'novel-item';
      li.innerHTML = `
        <span class="novel-title" title="${novel.novelTitle}">${novel.novelTitle}</span>
        <span class="novel-date">${formatDate(novel.analyzedAt)}</span>
        <button class="delete-btn" data-id="${novel.id}" title="删除">&times;</button>
      `;

      // 点击小说项跳转到对应页面
      li.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).classList.contains('delete-btn')) return;
        chrome.tabs.create({ url: novel.url });
      });

      // 删除按钮
      const deleteBtn = li.querySelector('.delete-btn');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await db.deleteNovel(novel.id);
          await renderNovelList();
        });
      }

      listEl.appendChild(li);
    }
  } catch {
    listEl.innerHTML = '<li class="empty-state">加载失败</li>';
  }
}

/**
 * 初始化 Popup UI
 */
async function init(): Promise<void> {
  const apiKeyInput = document.getElementById('api-key') as HTMLInputElement | null;
  const saveKeyBtn = document.getElementById('save-key') as HTMLButtonElement | null;
  const analyzeBtn = document.getElementById('analyze-btn') as HTMLButtonElement | null;
  const togglePanelBtn = document.getElementById('toggle-panel') as HTMLButtonElement | null;
  const settingsSection = document.querySelector('.settings-section') as HTMLElement | null;

  if (!apiKeyInput || !saveKeyBtn || !analyzeBtn || !togglePanelBtn || !settingsSection) {
    return;
  }

  // 加载已保存的 API Key
  const savedKey = await loadApiKey();
  if (savedKey) {
    apiKeyInput.value = savedKey;
    analyzeBtn.disabled = false;
  }

  // 保存 API Key
  saveKeyBtn.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showStatus(settingsSection, '请输入 API Key', 'error');
      return;
    }

    await saveApiKey(key);
    analyzeBtn.disabled = false;
    showStatus(settingsSection, 'API Key 已保存', 'success');
  });

  // 分析当前小说
  analyzeBtn.addEventListener('click', async () => {
    const tab = await getCurrentTab();
    popupLog('点击分析', { tabId: tab?.id, url: tab?.url });
    if (!tab?.id) {
      showStatus(settingsSection, '无法获取当前标签页', 'error');
      return;
    }

    try {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = '正在提取内容...';

      // 通过 background 中转，由 background 动态注入 content script
      popupLog('发送 EXTRACT_CONTENT');
      const response = (await new Promise<Record<string, unknown>>((resolve) => {
        chrome.runtime.sendMessage(
          {
            type: 'EXTRACT_CONTENT',
            payload: { url: tab.url ?? '', tabId: tab.id },
          },
          (resp) => resolve(resp as Record<string, unknown>),
        );
      })) as { content?: string } | undefined;

      popupLog('EXTRACT_CONTENT 响应:', response);

      if (!response?.content) {
        popupLog('提取内容失败');
        showStatus(settingsSection, '未能提取到小说内容', 'error');
        analyzeBtn.textContent = '分析当前小说';
        analyzeBtn.disabled = false;
        return;
      }

      popupLog(`提取内容成功, 长度: ${response.content.length}`);
      analyzeBtn.textContent = '正在分析...';

      // 发送 ANALYZE_NOVEL 消息到 background script 并等待响应
      const result = (await new Promise<Record<string, unknown>>((resolve) => {
        chrome.runtime.sendMessage(
          {
            type: 'ANALYZE_NOVEL',
            payload: {
              content: response.content,
              url: tab.url ?? '',
            },
          },
          (resp) => resolve(resp as Record<string, unknown>),
        );
      }));

      popupLog('ANALYZE_NOVEL 响应:', result);

      if (result?.error) {
        popupLog('分析失败:', result.error);
        showStatus(settingsSection, String(result.error), 'error');
      } else {
        popupLog('分析完成');
        showStatus(settingsSection, '分析完成', 'success');
        await renderNovelList();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '分析失败';
      showStatus(settingsSection, message, 'error');
    } finally {
      analyzeBtn.textContent = '分析当前小说';
      analyzeBtn.disabled = false;
    }
  });

  // 显示/隐藏时间线面板
  togglePanelBtn.addEventListener('click', async () => {
    const tab = await getCurrentTab();
    if (!tab?.id) {
      showStatus(settingsSection, '无法获取当前标签页', 'error');
      return;
    }

    try {
      const result = await new Promise<Record<string, unknown>>((resolve) => {
        chrome.runtime.sendMessage(
          { type: 'TOGGLE_PANEL', payload: { tabId: tab.id } },
          (resp) => resolve(resp as Record<string, unknown>),
        );
      });
      if (result?.error) {
        showStatus(settingsSection, String(result.error), 'error');
      }
    } catch {
      showStatus(settingsSection, '面板切换失败', 'error');
    }
  });

  // 监听分析进度消息
  chrome.runtime.onMessage.addListener((message: { type: string; payload?: { completed: number; total: number } }) => {
    if (message.type === 'ANALYSIS_PROGRESS' && message.payload) {
      const { completed, total } = message.payload;
      analyzeBtn.textContent = `分析中 ${completed}/${total}...`;
    }
    if (message.type === 'ANALYSIS_COMPLETE') {
      analyzeBtn.textContent = '分析当前小说';
      analyzeBtn.disabled = false;
      renderNovelList();
    }
  });

  // 渲染已分析小说列表
  await renderNovelList();
}

document.addEventListener('DOMContentLoaded', init);
