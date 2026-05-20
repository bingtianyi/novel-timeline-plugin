import { STORAGE_KEYS } from '../shared/constants';
import { NovelDatabase } from '../storage/db';

const db = new NovelDatabase();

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
    if (!tab?.id) {
      showStatus(settingsSection, '无法获取当前标签页', 'error');
      return;
    }

    try {
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = '正在提取内容...';

      // 发送 EXTRACT_CONTENT 消息到 content script
      const response = (await sendMessageToTab(tab.id, {
        type: 'EXTRACT_CONTENT',
        payload: { url: tab.url ?? '' },
      })) as { content?: string } | undefined;

      if (!response?.content) {
        showStatus(settingsSection, '未能提取到小说内容', 'error');
        analyzeBtn.textContent = '分析当前小说';
        analyzeBtn.disabled = false;
        return;
      }

      analyzeBtn.textContent = '正在分析...';

      // 发送 ANALYZE_NOVEL 消息到 background script
      chrome.runtime.sendMessage({
        type: 'ANALYZE_NOVEL',
        payload: {
          content: response.content,
          url: tab.url ?? '',
        },
      });

      showStatus(settingsSection, '分析请求已发送', 'success');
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
      await sendMessageToTab(tab.id, { type: 'TOGGLE_PANEL' });
    } catch {
      showStatus(settingsSection, '面板切换失败', 'error');
    }
  });

  // 渲染已分析小说列表
  await renderNovelList();
}

document.addEventListener('DOMContentLoaded', init);
