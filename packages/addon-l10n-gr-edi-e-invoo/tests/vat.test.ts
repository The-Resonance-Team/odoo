import { describe, expect, test } from 'bun:test';

import { greekVatCompact } from '@odoo/addon-l10n-gr-edi-e-invoo';

describe('greekVatCompact', () => {
  const vectors: [input: string | null | undefined, expected: string][] = [
    ['047747270', '047747270'],
    ['EL047747270', '047747270'],
    ['gr 047-747-270', '047747270'],
    ['047 747 270', '047747270'],
    ['47747270', '047747270'],
    [null, ''],
    [undefined, ''],
  ];
  for (const [input, expected] of vectors) {
    test(`${String(input)} becomes ${expected}`, () => {
      expect(greekVatCompact(input)).toBe(expected);
    });
  }
});
