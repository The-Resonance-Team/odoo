import { describe, expect, test } from 'bun:test';

import { checkPatterns, DATE_PATTERNS, TIME_PATTERNS, toRe } from '../index';

// Odoo 20 source: addons/base_import/models/base_import.py:1827-1895.

describe('toRe (base_import.py:1871-1895)', () => {
  test('anchors the pattern and matches the full value', () => {
    const regex = toRe('%Y-%m-%d');
    expect(regex.test('2024-01-02')).toBe(true);
    expect(regex.test('24-01-02')).toBe(false);
    expect(regex.test('2024/01/02')).toBe(false);
    expect(regex.test('2024-01-02 extra')).toBe(false);
  });

  test('numeric directives accept one or two digits', () => {
    expect(toRe('%H:%M').test('9:05')).toBe(true);
    expect(toRe('%H:%M').test('09:5')).toBe(true);
    expect(toRe('%H:%M').test('24:00')).toBe(false);
  });

  test('is case insensitive', () => {
    expect(toRe('%p').test('AM')).toBe(true);
    expect(toRe('%p').test('pm')).toBe(true);
  });

  test('whitespace in the pattern matches a whitespace run', () => {
    expect(toRe('%Y %m').test('2024     01')).toBe(true);
    expect(toRe('%Y %m').test('2024-01')).toBe(false);
  });

  test('escapes regex metacharacters from the pattern', () => {
    expect(toRe('%Y.%m').test('2024.01')).toBe(true);
    expect(toRe('%Y.%m').test('2024x01')).toBe(false);
  });
});

describe('checkPatterns (base_import.py:1857-1869)', () => {
  test('returns the first matching date pattern', () => {
    expect(checkPatterns(DATE_PATTERNS, ['2024-01-02'])).toBe('%Y-%m-%d');
    expect(checkPatterns(DATE_PATTERNS, ['02/01/2024'])).toBe('%m/%d/%Y');
    expect(checkPatterns(DATE_PATTERNS, ['31/12/2024'])).toBe('%d/%m/%Y');
  });

  test('returns the first matching time pattern', () => {
    expect(checkPatterns(TIME_PATTERNS, ['13:45:10'])).toBe('%H:%M:%S');
    expect(checkPatterns(TIME_PATTERNS, ['13:45'])).toBe('%H:%M');
    expect(checkPatterns(TIME_PATTERNS, ['1:45 PM'])).toBe('%I:%M %p');
  });

  test('every non-empty value must match', () => {
    expect(checkPatterns(DATE_PATTERNS, ['2024-01-02', 'not a date'])).toBeNull();
    expect(checkPatterns(DATE_PATTERNS, ['2024-01-02', ''])).toBe('%Y-%m-%d');
  });

  test('date objects are skipped', () => {
    expect(checkPatterns(['%Y-%m-%d'], [{ year: 2024, month: 1, day: 2 }])).toBe('%Y-%m-%d');
  });

  test('no pattern matching returns null', () => {
    expect(checkPatterns(TIME_PATTERNS, ['nope'])).toBeNull();
  });
});
