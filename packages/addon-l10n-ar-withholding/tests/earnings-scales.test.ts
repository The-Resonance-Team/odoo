import { describe, expect, test } from 'bun:test';

import { AR_EARNINGS_SCALES, NORMAL_SCALE, SCALE_119 } from '@odoo/addon-l10n-ar-withholding';

describe('shipped earnings scales', () => {
  test('both scales are the data/earnings_table_data.xml tables', () => {
    expect(AR_EARNINGS_SCALES.map((scale) => scale.xmlid)).toEqual([
      'l10n_ar_withholding.normal_scale',
      'l10n_ar_withholding.scale_119',
    ]);
    expect(NORMAL_SCALE.name).toBe('Normal Scale');
    expect(SCALE_119.name).toBe('Scale 119');
    expect(NORMAL_SCALE.lines).toHaveLength(8);
    expect(SCALE_119.lines).toHaveLength(8);
    expect(NORMAL_SCALE.lines.map((line) => line.toAmount)).toEqual([
      8000, 16000, 24000, 32000, 48000, 64000, 96000, 999999999,
    ]);
    expect(SCALE_119.lines.map((line) => line.toAmount)).toEqual([
      71000, 142000, 213000, 284000, 426000, 568000, 852000, 999999999,
    ]);
    expect(NORMAL_SCALE.lines.map((line) => line.percentage)).toEqual([
      5, 9, 12, 15, 19, 23, 27, 31,
    ]);
    expect(SCALE_119.lines.map((line) => line.percentage)).toEqual([5, 9, 12, 15, 19, 23, 27, 31]);
  });

  test('the brackets are ordered by to_amount', () => {
    for (const scale of AR_EARNINGS_SCALES) {
      const tops = scale.lines.map((line) => line.toAmount);
      expect(tops).toEqual([...tops].sort((left, right) => left - right));
    }
  });
});
