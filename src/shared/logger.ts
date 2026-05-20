/**
 * 调试日志工具
 * 将日志写入 localStorage 和页面 DOM，方便排查问题
 */

const LOG_KEY = 'novel_timeline_debug_log';
const MAX_LOGS = 100;

export function log(component: string, message: string, data?: unknown): void {
  const entry = {
    time: new Date().toLocaleTimeString(),
    component,
    message,
    data: data !== undefined ? JSON.stringify(data).slice(0, 200) : undefined,
  };

  // 写入 localStorage
  try {
    const logs = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]');
    logs.push(entry);
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);
    localStorage.setItem(LOG_KEY, JSON.stringify(logs));
  } catch {}

  // 写入 DOM（如果调试面板存在）
  const debugEl = document.getElementById('novel-timeline-debug');
  if (debugEl) {
    const line = document.createElement('div');
    line.style.cssText = 'font-size:11px;padding:2px 4px;border-bottom:1px solid #eee;font-family:monospace;';
    line.textContent = `[${entry.time}][${entry.component}] ${entry.message}`;
    if (data !== undefined) {
      line.textContent += ` | ${JSON.stringify(data).slice(0, 100)}`;
    }
    debugEl.appendChild(line);
    debugEl.scrollTop = debugEl.scrollHeight;
  }
}

export function getLogs(): string {
  try {
    const logs = JSON.parse(localStorage.getItem(LOG_KEY) ?? '[]');
    return logs
      .map((e: { time: string; component: string; message: string; data?: string }) =>
        `[${e.time}][${e.component}] ${e.message}${e.data ? ' | ' + e.data : ''}`,
      )
      .join('\n');
  } catch {
    return '(无日志)';
  }
}

export function clearLogs(): void {
  localStorage.removeItem(LOG_KEY);
}
