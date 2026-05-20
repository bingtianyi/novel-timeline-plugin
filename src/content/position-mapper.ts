/**
 * 位置映射器
 * 将文本偏移量映射到 DOM 元素
 */

interface TextNodeEntry {
  node: Text;
  startOffset: number;
  element: Element;
}

/** findElementAtOffset 返回值 */
export interface OffsetLocation {
  element: Element;
  offsetInElement: number;
}

/** 排除的元素标签集合 */
const EXCLUDED_TAGS = new Set(['SCRIPT', 'STYLE', 'NAV', 'HEADER', 'FOOTER', 'ASIDE']);

export class PositionMapper {
  private root: Element;
  private index: TextNodeEntry[] = [];
  private totalLength = 0;

  constructor(root: Element) {
    this.root = root;
    this.buildIndex();
  }

  /**
   * 构建文本节点索引
   * 遍历所有文本节点，排除特定元素内的节点
   */
  buildIndex(): void {
    this.index = [];
    this.totalLength = 0;

    const walker = document.createTreeWalker(this.root, NodeFilter.SHOW_TEXT);

    let node: Text | null;
    while ((node = walker.nextNode() as Text | null)) {
      const parent = node.parentElement;
      if (!parent) continue;

      // 检查是否在排除的元素内
      if (this.isInsideExcludedElement(parent)) continue;

      const textContent = node.textContent ?? '';
      if (textContent.length === 0) continue;

      this.index.push({
        node,
        startOffset: this.totalLength,
        element: parent,
      });

      this.totalLength += textContent.length;
    }
  }

  /**
   * 检查元素是否位于排除标签内
   */
  private isInsideExcludedElement(element: Element): boolean {
    let current: Element | null = element;
    while (current && current !== this.root) {
      if (EXCLUDED_TAGS.has(current.tagName)) return true;
      current = current.parentElement;
    }
    return false;
  }

  /**
   * 查找指定偏移量对应的元素和元素内偏移
   * 超出范围返回 null
   */
  findElementAtOffset(offset: number): OffsetLocation | null {
    if (offset < 0 || offset >= this.totalLength) return null;

    // 二分查找最后一个 startOffset <= offset 的条目
    let low = 0;
    let high = this.index.length - 1;
    let result = -1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      if (this.index[mid].startOffset <= offset) {
        result = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    if (result === -1) return null;

    const entry = this.index[result];
    return {
      element: entry.element,
      offsetInElement: offset - entry.startOffset,
    };
  }

  /**
   * 高亮文本范围
   * - 单元素内：用 Range + surroundContents 包裹为 span.nl-highlight
   * - 跨元素：降级为给父元素添加 class
   * - 滚动到可见位置
   */
  highlightRange(startOffset: number, endOffset: number): Element | null {
    this.clearHighlights();

    const start = this.findElementAtOffset(startOffset);
    const end = this.findElementAtOffset(endOffset - 1);

    if (!start || !end) return null;

    // 跨元素降级处理
    if (start.element !== end.element) {
      return this.highlightCrossElement(startOffset, endOffset);
    }

    // 同元素内高亮
    return this.highlightSameElement(start, endOffset - startOffset - start.offsetInElement + start.offsetInElement, startOffset, endOffset);
  }

  /**
   * 同元素内高亮
   */
  private highlightSameElement(
    start: OffsetLocation,
    _length: number,
    startOffset: number,
    endOffset: number,
  ): Element | null {
    const textNode = this.findTextNodeInRange(start.element, startOffset, endOffset);
    if (!textNode) return null;

    try {
      const range = document.createRange();
      range.setStart(textNode.node, startOffset - textNode.startOffset);
      range.setEnd(textNode.node, endOffset - textNode.startOffset);

      const span = document.createElement('span');
      span.className = 'nl-highlight';
      range.surroundContents(span);
      span.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return span;
    } catch {
      // surroundContents 失败时降级
      start.element.classList.add('nl-highlight');
      start.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return start.element;
    }
  }

  /**
   * 跨元素高亮（降级）
   */
  private highlightCrossElement(startOffset: number, endOffset: number): Element | null {
    const start = this.findElementAtOffset(startOffset);
    if (!start) return null;

    // 找到包含起始和结束的共同祖先
    const startEntry = this.findTextNodeEntry(startOffset);
    const endEntry = this.findTextNodeEntry(endOffset - 1);
    if (!startEntry || !endEntry) return null;

    const ancestor = this.findCommonAncestor(startEntry.node, endEntry.node);
    if (!ancestor) return null;

    ancestor.classList.add('nl-highlight');
    ancestor.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return ancestor;
  }

  /**
   * 在指定元素内查找包含偏移量的文本节点条目
   */
  private findTextNodeInRange(element: Element, startOffset: number, endOffset: number): TextNodeEntry | null {
    for (const entry of this.index) {
      if (entry.element !== element) continue;
      const nodeEnd = entry.startOffset + (entry.node.textContent?.length ?? 0);
      if (entry.startOffset <= startOffset && nodeEnd >= endOffset) {
        return entry;
      }
    }
    return null;
  }

  /**
   * 查找包含指定偏移量的文本节点条目
   */
  private findTextNodeEntry(offset: number): TextNodeEntry | null {
    for (let i = this.index.length - 1; i >= 0; i--) {
      if (this.index[i].startOffset <= offset) return this.index[i];
    }
    return null;
  }

  /**
   * 查找两个节点的共同祖先
   */
  private findCommonAncestor(node1: Node, node2: Node): Element | null {
    let ancestor: Node | null = node1;
    while (ancestor) {
      if (ancestor.contains(node2)) return ancestor as Element;
      ancestor = ancestor.parentNode;
    }
    return null;
  }

  /**
   * 清除所有高亮
   * 移除 .nl-highlight 元素，保留子节点
   */
  clearHighlights(): void {
    const highlights = this.root.querySelectorAll('.nl-highlight');
    highlights.forEach((el) => {
      const parent = el.parentNode;
      if (!parent) return;

      // 保留子节点
      while (el.firstChild) {
        parent.insertBefore(el.firstChild, el);
      }
      parent.removeChild(el);
    });

    // 合并相邻的文本节点
    this.root.normalize();
  }

  /**
   * 获取总文本长度
   */
  getTotalLength(): number {
    return this.totalLength;
  }
}
