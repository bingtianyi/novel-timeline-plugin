/**
 * 共享工具函数
 * Novel Timeline Plugin 的通用工具函数
 */

/**
 * 生成唯一 ID
 * @returns 格式为 `${timestamp}-${random}` 的唯一标识符
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * 从 URL 中提取域名
 * @param url 完整的 URL 字符串
 * @returns 域名字符串，解析失败时返回 'unknown'
 */
export function getDomain(url: string): string {
  try {
    const { hostname } = new URL(url);
    return hostname;
  } catch {
    return 'unknown';
  }
}

/**
 * 防抖函数
 * @param fn 需要防抖的函数
 * @param delay 延迟时间（毫秒）
 * @returns 防抖后的函数
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timerId: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
    timerId = setTimeout(() => {
      fn(...args);
      timerId = null;
    }, delay);
  };
}

/**
 * 截断文本
 * @param text 原始文本
 * @param maxLength 最大长度
 * @returns 截断后的文本，超出部分用省略号替代
 */
export function truncate(text: string, maxLength: number): string {
  if (maxLength < 0) {
    return text;
  }
  if (text.length <= maxLength) {
    return text;
  }
  if (maxLength <= 3) {
    return text.slice(0, maxLength);
  }
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * 为 DOM 元素构建 CSS 选择器路径
 * @param element DOM 元素
 * @returns 唯一标识该元素的 CSS 选择器字符串
 */
export function buildSelectorPath(element: Element): string {
  const segments: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.documentElement) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      selector = `#${current.id}`;
      segments.unshift(selector);
      break;
    }

    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (child) => child.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    segments.unshift(selector);
    current = current.parentElement;
  }

  return segments.join(' > ');
}
