import { describe, expect, test } from 'bun:test';

import { printingDateDefault } from '../index';

describe('printing date default', () => {
  test('is the caller today, unchanged', () => {
    expect(printingDateDefault('2026-12-22')).toBe('2026-12-22');
  });

  test('validates the day', () => {
    expect(() => printingDateDefault('not a day')).toThrow('invalid calendar date');
  });
});
