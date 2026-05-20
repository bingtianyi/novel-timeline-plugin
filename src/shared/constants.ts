/**
 * 共享常量定义
 * Novel Timeline Plugin 的配置常量
 */

export const STORAGE_KEYS = {
  NOVELS: 'novel_timeline_novels',
  SETTINGS: 'novel_timeline_settings',
  API_KEY: 'novel_timeline_api_key',
} as const;

export const AI_CONFIG = {
  BASE_URL: 'https://token-plan-cn.xiaomimimo.com/anthropic',
  MODEL: 'mimo-v2.5-pro',
  MAX_TOKENS: 4096,
  CHUNK_SIZE: 5000,
} as const;

export const TIMELINE_CONFIG = {
  MIN_EVENT_DISTANCE: 50,
  MAX_EVENTS_VISIBLE: 50,
  ZOOM_LEVELS: [0.5, 1, 2, 4],
} as const;

interface SiteSelector {
  content: string;
  title: string;
  chapterList: string;
}

export const NOVEL_SITE_SELECTORS: Record<string, SiteSelector> = {
  'qidian.com': {
    content: '.read-content',
    title: '.book-info h1 em',
    chapterList: '.volume-wrap .chapter-li a',
  },
  'zongheng.com': {
    content: '.content',
    title: '.book-name',
    chapterList: '.chapter-list a',
  },
  'jjwxc.net': {
    content: '.noveltext',
    title: '.noveltitle',
    chapterList: '.novelbody td a',
  },
  'default': {
    content: '#content, .content, .novel-content, article',
    title: 'h1, .title, .book-title',
    chapterList: '.chapter-list a, .catalog a, nav a',
  },
};
