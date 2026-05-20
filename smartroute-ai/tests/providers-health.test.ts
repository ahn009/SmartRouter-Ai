import { describe, it, expect } from 'vitest';
import { scoreFromResult } from '../src/providers/health';

describe('Provider Health', () => {
  it('scores success as 100', () => {
    expect(scoreFromResult(true)).toBe(100);
  });

  it('scores rate-limited as low', () => {
    expect(scoreFromResult(false, true, 'rate limit')).toBe(20);
  });

  it('scores auth 401 as very low', () => {
    expect(scoreFromResult(false, false, '401 Invalid authentication credentials')).toBe(10);
  });

  it('scores generic failures as medium-low', () => {
    expect(scoreFromResult(false, false, 'some error')).toBe(30);
  });
});
