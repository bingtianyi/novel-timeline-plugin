import { describe, it, expect } from 'vitest';
import { AIClient } from '../../../src/ai/client';

describe('AIClient', () => {
  describe('constructor', () => {
    it('空 apiKey 抛错', () => {
      expect(() => new AIClient('')).toThrow('API key 不能为空');
    });

    it('空白字符串 apiKey 抛错', () => {
      expect(() => new AIClient('   ')).toThrow('API key 不能为空');
    });

    it('有效 apiKey 不抛错', () => {
      expect(() => new AIClient('test-api-key')).not.toThrow();
    });
  });

  describe('splitIntoChunks', () => {
    it('短文本不拆分', () => {
      const client = new AIClient('test-key');
      const text = '短文本内容';
      const result = client.splitIntoChunks(text, 1000);
      expect(result).toEqual([text]);
    });

    it('正确按段落边界分割', () => {
      const client = new AIClient('test-key');
      const text = '第一段内容很长很长很长。\n\n第二段内容也很长很长。\n\n第三段内容。';
      const result = client.splitIntoChunks(text, 30);

      expect(result.length).toBeGreaterThan(1);
      // 每块都不超过 chunkSize
      for (const chunk of result) {
        expect(chunk.length).toBeLessThanOrEqual(30);
      }
      // 合并后等于原文
      expect(result.join('')).toBe(text);
    });

    it('无段落边界时按换行分割', () => {
      const client = new AIClient('test-key');
      const text = '第一行内容很长\n第二行内容很长\n第三行内容很长';
      const result = client.splitIntoChunks(text, 20);

      expect(result.length).toBeGreaterThan(1);
      expect(result.join('')).toBe(text);
    });

    it('chunkSize 大于文本长度时不拆分', () => {
      const client = new AIClient('test-key');
      const text = 'hello';
      const result = client.splitIntoChunks(text, 100);
      expect(result).toEqual(['hello']);
    });

    it('空文本返回单元素数组', () => {
      const client = new AIClient('test-key');
      const result = client.splitIntoChunks('', 100);
      expect(result).toEqual(['']);
    });
  });
});
