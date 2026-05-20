import { describe, it, expect } from 'vitest';
import { ContentExtractor } from '../../src/content/extractor';

const extractor = new ContentExtractor();

describe('ContentExtractor.detectSite', () => {
  it('识别起点中文网域名', () => {
    expect(extractor.detectSite('https://www.qidian.com/chapter/123')).toBe('qidian.com');
  });

  it('识别纵横中文网域名', () => {
    expect(extractor.detectSite('https://book.zongheng.com/read/456')).toBe('zongheng.com');
  });

  it('识别晋江文学城域名', () => {
    expect(extractor.detectSite('https://www.jjwxc.net/onebook.php?id=789')).toBe('jjwxc.net');
  });

  it('未知域名返回 default', () => {
    expect(extractor.detectSite('https://example.com/novel')).toBe('default');
  });

  it('无效 URL 返回 default', () => {
    expect(extractor.detectSite('not-a-url')).toBe('default');
  });
});

describe('ContentExtractor.cleanText', () => {
  it('移除广告行但保留正文', () => {
    const raw = [
      '正文内容第一段',
      '请收藏本站',
      '正文内容第二段',
      '百度搜索',
      '正文内容第三段',
    ].join('\n');

    const cleaned = extractor.cleanText(raw);
    expect(cleaned).toContain('正文内容第一段');
    expect(cleaned).toContain('正文内容第二段');
    expect(cleaned).toContain('正文内容第三段');
    expect(cleaned).not.toContain('请收藏本站');
    expect(cleaned).not.toContain('百度搜索');
  });

  it('移除所有已知广告模式', () => {
    const adLines = [
      '请收藏本站',
      '最新网址',
      '手机阅读',
      '加入书签',
      '推荐票',
      '月票',
      '点击下一页',
      '百度搜索',
      '天才一秒记住',
    ].join('\n');

    const cleaned = extractor.cleanText(adLines);
    expect(cleaned.trim()).toBe('');
  });

  it('移除空行', () => {
    const raw = '正文\n\n\n正文二';
    const cleaned = extractor.cleanText(raw);
    expect(cleaned).not.toContain('\n\n');
  });

  it('保留不含广告的正常文本', () => {
    const raw = '段落一\n段落二\n段落三';
    const cleaned = extractor.cleanText(raw);
    expect(cleaned).toBe('段落一\n段落二\n段落三');
  });
});

describe('ContentExtractor.getSelectors', () => {
  it('返回已知站点的正确选择器', () => {
    const selectors = extractor.getSelectors('https://www.qidian.com/read');
    expect(selectors.content).toBe('.read-content');
    expect(selectors.title).toBe('.book-info h1 em');
  });

  it('未知站点返回 default 选择器', () => {
    const selectors = extractor.getSelectors('https://example.com');
    expect(selectors.content).toBe('#content, .content, .novel-content, article');
  });
});
