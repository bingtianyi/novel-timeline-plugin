/**
 * 内容提取器
 * 从小说网站页面提取正文内容
 */

import { getDomain } from '../shared/utils';
import { NOVEL_SITE_SELECTORS } from '../shared/constants';
import { ContentOverlay } from './overlay';

interface SiteSelectors {
  content: string;
  title: string;
  chapterList: string;
}

interface ExtractedContent {
  title: string;
  content: string;
}

/**
 * 根据已知域名匹配站点标识
 */
function matchKnownSite(hostname: string): string | null {
  const knownSites: Record<string, string> = {
    'qidian.com': 'qidian.com',
    'zongheng.com': 'zongheng.com',
    'jjwxc.net': 'jjwxc.net',
  };

  for (const [pattern, siteKey] of Object.entries(knownSites)) {
    if (hostname.includes(pattern)) {
      return siteKey;
    }
  }
  return null;
}

export class ContentExtractor {
  /**
   * 根据 URL 识别小说网站
   * 已知站点返回站点标识，未知返回 'default'
   */
  detectSite(url: string): string {
    const hostname = getDomain(url);
    return matchKnownSite(hostname) ?? 'default';
  }

  /**
   * 获取对应站点的 CSS 选择器
   */
  getSelectors(url: string): SiteSelectors {
    const site = this.detectSite(url);
    return NOVEL_SITE_SELECTORS[site] ?? NOVEL_SITE_SELECTORS['default'];
  }

  /**
   * 清洗文本，移除广告和无关内容
   */
  cleanText(raw: string): string {
    const adPatterns = [
      /请收藏本站/,
      /最新网址/,
      /手机阅读/,
      /加入书签/,
      /推荐票/,
      /月票/,
      /点击下一页/,
      /百度搜索/,
      /天才一秒记住/,
    ];

    const lines = raw.split('\n');
    const cleanedLines = lines.filter((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        return false;
      }
      return !adPatterns.some((pattern) => pattern.test(trimmed));
    });

    return cleanedLines.join('\n');
  }

  /**
   * 从当前页面 DOM 提取内容
   * 注意：此方法依赖浏览器 DOM 环境
   */
  extractFromDOM(selectors: SiteSelectors): ExtractedContent | null {
    const contentEl = document.querySelector(selectors.content);
    const titleEl = document.querySelector(selectors.title);

    if (!contentEl) {
      return null;
    }

    const rawContent = contentEl.textContent ?? '';
    const rawTitle = titleEl?.textContent ?? '';

    return {
      title: rawTitle.trim(),
      content: this.cleanText(rawContent),
    };
  }
}

let overlayInstance: ContentOverlay | null = null;

export function onExecute(): void {
  if (!overlayInstance) {
    overlayInstance = new ContentOverlay();
  }
}
