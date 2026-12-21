import { describe, expect, test } from 'bun:test';

import { recordSlug, slugifyOne } from '../index';

// Odoo 20 source: odoo-old/odoo/addons/base/models/ir_http.py:195-230 and
// odoo-old/addons/website/models/ir_http.py:47-54 (pinned 67611077d3ee).

describe('slugifyOne (base ir_http.py:195-214)', () => {
  test('replaces invalid characters, collapses and trims dashes', () => {
    expect(slugifyOne('Hello World!')).toBe('hello-world');
    expect(slugifyOne('  --Hello--World--  ')).toBe('hello-world');
    expect(slugifyOne('a_b')).toBe('a-b');
  });

  test('keeps unicode letters and combining marks', () => {
    // The Odoo docstring example: ^h☺e$#!l(%l}o 你好& -> h-e-l-l-o-你好
    expect(slugifyOne('^h☺e$#!l(%l}o 你好&')).toBe('h-e-l-l-o-你好');
    expect(slugifyOne('Héllo')).toBe('héllo');
  });

  test('truncates to max_length in code points', () => {
    expect(slugifyOne('abcdef', 3)).toBe('abc');
    expect(slugifyOne('你好世界', 2)).toBe('你好');
  });
});

describe('recordSlug (website ir_http.py:47-54, base :216-230)', () => {
  test('slugifies the display name and appends the id', () => {
    expect(recordSlug({ id: 42, displayName: 'Test Event' })).toBe('test-event-42');
  });

  test('prefers the seo name on a saved record', () => {
    expect(recordSlug({ id: 7, displayName: 'Test Event', seoName: 'Custom Seo' })).toBe(
      'custom-seo-7',
    );
  });

  test('falls back on the bare id when the slug is empty', () => {
    expect(recordSlug({ id: 5, displayName: '☺' })).toBe('5');
  });

  test('refuses a non-existent record', () => {
    expect(() => recordSlug({ id: null, displayName: 'x' })).toThrow(
      'Cannot slug non-existent record',
    );
  });
});
