import { describe, it, expect } from 'vitest';
import { generateId, getDomain, truncate } from '../../src/shared/utils';

describe('generateId', () => {
  it('should return a string', () => {
    const id = generateId();
    expect(typeof id).toBe('string');
  });

  it('should contain a timestamp and random part separated by hyphen', () => {
    const id = generateId();
    const parts = id.split('-');
    expect(parts.length).toBeGreaterThanOrEqual(2);
  });

  it('should start with a numeric timestamp', () => {
    const id = generateId();
    const timestamp = id.split('-')[0];
    expect(Number(timestamp)).toBeGreaterThan(0);
  });

  it('should generate unique IDs on consecutive calls', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });
});

describe('getDomain', () => {
  it('should extract hostname from a full URL', () => {
    expect(getDomain('https://www.qidian.com/chapter/123')).toBe('www.qidian.com');
  });

  it('should extract hostname from HTTP URL', () => {
    expect(getDomain('http://zongheng.com/book/456')).toBe('zongheng.com');
  });

  it('should extract hostname with port', () => {
    expect(getDomain('https://localhost:3000/page')).toBe('localhost');
  });

  it('should return "unknown" for invalid URL', () => {
    expect(getDomain('not-a-url')).toBe('unknown');
  });

  it('should return "unknown" for empty string', () => {
    expect(getDomain('')).toBe('unknown');
  });
});

describe('truncate', () => {
  it('should return the original text if shorter than maxLength', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  it('should return the original text if equal to maxLength', () => {
    expect(truncate('hello', 5)).toBe('hello');
  });

  it('should truncate and add ellipsis when text exceeds maxLength', () => {
    expect(truncate('hello world', 8)).toBe('hello...');
  });

  it('should handle maxLength of 3 by returning first 3 chars without ellipsis', () => {
    expect(truncate('hello', 3)).toBe('hel');
  });

  it('should handle maxLength of 0 by returning empty string', () => {
    expect(truncate('hello', 0)).toBe('');
  });

  it('should handle negative maxLength by returning original text', () => {
    expect(truncate('hello', -1)).toBe('hello');
  });

  it('should handle empty text', () => {
    expect(truncate('', 5)).toBe('');
  });
});
