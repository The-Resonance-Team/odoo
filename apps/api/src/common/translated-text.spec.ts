import { describe, expect, test } from 'bun:test';

import { resolveTranslatedText } from './translated-text';

describe('resolveTranslatedText', () => {
  test('a plain string is already resolved', () => {
    expect(resolveTranslatedText('Vietnam')).toBe('Vietnam');
  });

  test('the requested language wins, then en_US', () => {
    const name = { en_US: 'Vietnam', vi_VN: 'Việt Nam' };
    expect(resolveTranslatedText(name, 'vi_VN')).toBe('Việt Nam');
    expect(resolveTranslatedText(name, 'fr_FR')).toBe('Vietnam');
  });

  test('without en_US the first string value in sorted key order is used', () => {
    expect(resolveTranslatedText({ zh_CN: '越南', vi_VN: 'Việt Nam' }, 'fr_FR')).toBe('Việt Nam');
  });

  test('null, arrays and records without a string value resolve to null', () => {
    expect(resolveTranslatedText(null)).toBeNull();
    expect(resolveTranslatedText(['x'])).toBeNull();
    expect(resolveTranslatedText({ en_US: 3 })).toBeNull();
  });
});
