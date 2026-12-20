import { describe, expect, test } from 'bun:test';

import { PL_GTU_CODES } from '@odoo/addon-l10n-pl';

describe('product.template GTU selection (l10n_pl models/product.py:7-25)', () => {
  test('pins the 13 codes in source order', () => {
    expect(PL_GTU_CODES.map((code) => code.value)).toEqual([
      'GTU_01',
      'GTU_02',
      'GTU_03',
      'GTU_04',
      'GTU_05',
      'GTU_06',
      'GTU_07',
      'GTU_08',
      'GTU_09',
      'GTU_10',
      'GTU_11',
      'GTU_12',
      'GTU_13',
    ]);
  });

  test('each code is unique and labelled with its value', () => {
    expect(new Set(PL_GTU_CODES.map((code) => code.value)).size).toBe(13);
    for (const code of PL_GTU_CODES) expect(code.label.startsWith(`${code.value} - `)).toBe(true);
    expect(PL_GTU_CODES.find((code) => code.value === 'GTU_05')?.label).toBe('GTU_05 - Wastes');
    expect(PL_GTU_CODES.at(-1)?.label).toBe(
      'GTU_13 - Transport services and warehouse management services',
    );
  });
});
