/**
 * PositionMapper 单元测试
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PositionMapper } from '../../src/content/position-mapper';

describe('PositionMapper', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    container.innerHTML = '';

    document.body.innerHTML = '';
    document.body.appendChild(container);
  });

  function createParagraphs(texts: string[]): HTMLDivElement {
    container.innerHTML = '';
    texts.forEach((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      container.appendChild(p);
    });
    return container;
  }

  describe('findElementAtOffset', () => {
    it('offset 0 返回第一段元素', () => {
      const root = createParagraphs(['第一段内容', '第二段内容']);
      const mapper = new PositionMapper(root);

      const result = mapper.findElementAtOffset(0);

      expect(result).not.toBeNull();
      expect(result!.element).toBe(root.children[0]);
      expect(result!.offsetInElement).toBe(0);
    });

    it('中间偏移量正确定位到第二段', () => {
      const root = createParagraphs(['第一段', '第二段内容']);
      const mapper = new PositionMapper(root);

      // '第一段' 长度为 3，偏移量 3 应指向第二段
      const result = mapper.findElementAtOffset(3);

      expect(result).not.toBeNull();
      expect(result!.element).toBe(root.children[1]);
      expect(result!.offsetInElement).toBe(0);
    });

    it('第二段内的偏移量正确定位', () => {
      const root = createParagraphs(['第一段', '第二段内容']);
      const mapper = new PositionMapper(root);

      // 偏移量 5 = '第一段'(3) + 第二段内的偏移 2
      const result = mapper.findElementAtOffset(5);

      expect(result).not.toBeNull();
      expect(result!.element).toBe(root.children[1]);
      expect(result!.offsetInElement).toBe(2);
    });

    it('超出范围返回 null', () => {
      const root = createParagraphs(['第一段', '第二段']);
      const mapper = new PositionMapper(root);

      const totalLength = mapper.getTotalLength();
      expect(mapper.findElementAtOffset(totalLength)).toBeNull();
      expect(mapper.findElementAtOffset(-1)).toBeNull();
      expect(mapper.findElementAtOffset(totalLength + 100)).toBeNull();
    });

    it('负数偏移量返回 null', () => {
      const root = createParagraphs(['测试内容']);
      const mapper = new PositionMapper(root);

      expect(mapper.findElementAtOffset(-1)).toBeNull();
    });
  });

  describe('highlightRange', () => {
    it('创建高亮元素', () => {
      const root = createParagraphs(['这是测试文本内容']);
      const mapper = new PositionMapper(root);

      const highlight = mapper.highlightRange(0, 4);

      expect(highlight).not.toBeNull();
      expect(highlight!.classList.contains('nl-highlight')).toBe(true);
      expect(highlight!.textContent).toBe('这是测试');
    });

    it('高亮会清除之前的高亮', () => {
      const root = createParagraphs(['这是测试文本内容']);
      const mapper = new PositionMapper(root);

      mapper.highlightRange(0, 2);
      mapper.highlightRange(4, 6);

      const highlights = root.querySelectorAll('.nl-highlight');
      expect(highlights.length).toBe(1);
      expect(highlights[0].textContent).toBe('文本');
    });

    it('超出范围返回 null', () => {
      const root = createParagraphs(['短文本']);
      const mapper = new PositionMapper(root);

      const result = mapper.highlightRange(0, 100);
      expect(result).toBeNull();
    });
  });

  describe('clearHighlights', () => {
    it('移除高亮元素并保留子节点', () => {
      const root = createParagraphs(['这是测试文本']);
      const mapper = new PositionMapper(root);

      mapper.highlightRange(0, 4);
      expect(root.querySelector('.nl-highlight')).not.toBeNull();

      mapper.clearHighlights();
      expect(root.querySelector('.nl-highlight')).toBeNull();
      // 文本内容应保留
      expect(root.querySelector('p')?.textContent).toBe('这是测试文本');
    });

    it('没有高亮时调用不报错', () => {
      const root = createParagraphs(['测试']);
      const mapper = new PositionMapper(root);

      expect(() => mapper.clearHighlights()).not.toThrow();
    });
  });

  describe('排除元素', () => {
    it('排除 nav/header/footer/aside 内的文本', () => {
      container.innerHTML = '';
      const p = document.createElement('p');
      p.textContent = '正文内容';
      container.appendChild(p);

      const nav = document.createElement('nav');
      nav.textContent = '导航内容';
      container.appendChild(nav);

      const header = document.createElement('header');
      header.textContent = '头部内容';
      container.appendChild(header);

      const footer = document.createElement('footer');
      footer.textContent = '底部内容';
      container.appendChild(footer);

      const aside = document.createElement('aside');
      aside.textContent = '侧边内容';
      container.appendChild(aside);

      const mapper = new PositionMapper(container);

      // 只应索引 '正文内容' (4个字符)
      expect(mapper.getTotalLength()).toBe(4);

      const result = mapper.findElementAtOffset(0);
      expect(result).not.toBeNull();
      expect(result!.element.tagName).toBe('P');
    });

    it('排除嵌套在排除元素内的文本', () => {
      container.innerHTML = '';
      const p = document.createElement('p');
      p.textContent = '可见';
      container.appendChild(p);

      const div = document.createElement('div');
      const nav = document.createElement('nav');
      const span = document.createElement('span');
      span.textContent = '隐藏文本';
      nav.appendChild(span);
      div.appendChild(nav);
      container.appendChild(div);

      const mapper = new PositionMapper(container);
      expect(mapper.getTotalLength()).toBe(2); // '可见'
    });
  });

  describe('getTotalLength', () => {
    it('正确计算总长度', () => {
      const root = createParagraphs(['abc', 'defgh']);
      const mapper = new PositionMapper(root);

      expect(mapper.getTotalLength()).toBe(8);
    });

    it('空内容返回 0', () => {
      container.innerHTML = '';
      const mapper = new PositionMapper(container);

      expect(mapper.getTotalLength()).toBe(0);
    });
  });
});
