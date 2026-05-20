/**
 * 小说摘要面板组件
 * 显示小说分析结果的摘要信息
 */

import type { NovelAnalysis } from '../shared/types';

export class SummaryPanel {
  private container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  /**
   * 渲染小说摘要面板
   */
  render(analysis: NovelAnalysis): void {
    const titleEl = document.createElement('h2');
    titleEl.textContent = analysis.novelTitle;

    const summaryEl = document.createElement('p');
    summaryEl.className = 'plot-summary';
    summaryEl.textContent = analysis.plotSummary;

    const charactersSection = this.createCharactersSection(analysis);
    const turningPointsSection = this.createTurningPointsSection(analysis);

    this.container.replaceChildren(
      titleEl,
      summaryEl,
      charactersSection,
      turningPointsSection,
    );
  }

  private createCharactersSection(analysis: NovelAnalysis): HTMLElement {
    const section = document.createElement('section');
    section.className = 'characters-section';

    const heading = document.createElement('h3');
    heading.textContent = '人物列表';
    section.appendChild(heading);

    const list = document.createElement('ul');
    for (const character of analysis.characters) {
      const item = document.createElement('li');

      const aliasesStr =
        character.aliases.length > 0
          ? ` (别名: ${character.aliases.join(', ')})`
          : '';

      const relationshipsStr =
        character.relationships.length > 0
          ? ` — 关系: ${character.relationships.map((r) => r.relationship).join(', ')}`
          : '';

      item.textContent = `${character.name}${aliasesStr}${relationshipsStr}`;
      list.appendChild(item);
    }
    section.appendChild(list);

    return section;
  }

  private createTurningPointsSection(analysis: NovelAnalysis): HTMLElement {
    const section = document.createElement('section');
    section.className = 'turning-points-section';

    const heading = document.createElement('h3');
    heading.textContent = '关键转折点';
    section.appendChild(heading);

    const list = document.createElement('ul');
    const turningPoints = analysis.events.filter((e) => e.isTurningPoint);
    for (const event of turningPoints) {
      const item = document.createElement('li');
      item.textContent = `${event.storyTime} - ${event.summary}`;
      list.appendChild(item);
    }
    section.appendChild(list);

    return section;
  }

  /**
   * 清空面板
   */
  clear(): void {
    this.container.replaceChildren();
  }
}
