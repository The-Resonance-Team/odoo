import { describe, expect, it } from 'bun:test';

import { cleanTextContent, csvEscape, detectIndexableType, indexCacheKey } from '../index';

describe('attachment_indexation', () => {
  it('cleans text content like Odoo', () => {
    expect(cleanTextContent('a\x00b\r\n\t c')).toBe('ab\nc');
    expect(cleanTextContent('a\n\n\n b   c')).toBe('a\n\nb c');
    expect(cleanTextContent('')).toBe('');
  });

  it('escapes csv cells', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('a"b')).toBe('"a""b"');
    expect(csvEscape(null)).toBe('');
  });

  it('detects indexable types from extension or mimetype', () => {
    expect(detectIndexableType({ extension: '.PDF' })).toBe('pdf');
    expect(
      detectIndexableType({
        mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    ).toBe('xlsx');
    expect(detectIndexableType({ mimetype: 'image/png' })).toBeNull();
  });

  it('uses checksum as cache key only when present', () => {
    expect(indexCacheKey({ checksum: 'abc' })).toBe('abc');
    expect(indexCacheKey({ checksum: '  ' })).toBeNull();
  });
});
