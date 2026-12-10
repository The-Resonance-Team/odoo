import { describe, expect, test } from 'bun:test';

import { computePreview } from '../index';

// computePreview is the public path through html_to_inner_content, which is
// where Odoo unescapes entities with Python html.unescape. Expected values come
// from python3.12; see issue #230. The A/B wrapper keeps surrounding text so
// the decoded reference is visible.
const decode = (reference: string): string => computePreview('A' + reference + 'B');

describe('HTML entity decoding matches Python html.unescape', () => {
  test('plain numeric references', () => {
    expect(decode('&#65;')).toBe('AAB');
    expect(decode('&#x41;')).toBe('AAB');
  });

  test('invalid charrefs are remapped', () => {
    expect(decode('&#0;')).toBe('A\ufffdB');
    expect(decode('&#x80;')).toBe('A\u20acB');
    expect(decode('&#x9F;')).toBe('A\u0178B');
  });

  test('surrogates and out-of-range become the replacement character', () => {
    expect(decode('&#xD800;')).toBe('A\ufffdB');
    expect(decode('&#x110000;')).toBe('A\ufffdB');
  });

  test('invalid code points become empty', () => {
    // 0x9f is remapped by _invalid_charrefs first, so it is not in this group.
    for (const reference of [
      '&#1;',
      '&#x7f;',
      '&#xFDD0;',
      '&#xFFFF;',
      '&#x10FFFE;',
      '&#x10FFFF;',
    ]) {
      expect(decode(reference)).toBe('AB');
    }
    // The ranges' neighbours survive.
    expect(decode('&#xFDCF;')).toBe('A\uFDCFB');
    expect(decode('&#xFDF0;')).toBe('A\uFDF0B');
  });
});
