import { describe, expect, test } from 'bun:test';

import { IT_EXEMPT_REASONS, itExemptReasonLabel } from '@odoo/addon-l10n-it';

describe('Italian exoneration codes (l10n_it account_tax.py:9-35)', () => {
  test('pins the 21 selection values in declared order', () => {
    expect(IT_EXEMPT_REASONS).toHaveLength(21);
    expect(IT_EXEMPT_REASONS.map((row) => row.code)).toEqual([
      'N1',
      'N2.1',
      'N2.2',
      'N3.1',
      'N3.2',
      'N3.3',
      'N3.4',
      'N3.5',
      'N3.6',
      'N4',
      'N5',
      'N6.1',
      'N6.2',
      'N6.3',
      'N6.4',
      'N6.5',
      'N6.6',
      'N6.7',
      'N6.8',
      'N6.9',
      'N7',
    ]);
    expect(new Set(IT_EXEMPT_REASONS.map((row) => row.code)).size).toBe(21);
  });

  test('keeps the source labels verbatim, including the N6.7 typo', () => {
    expect(itExemptReasonLabel('N1')).toBe('[N1] Escluse ex art. 15');
    expect(itExemptReasonLabel('N6.7')).toBe(
      '[N6.7] Inversione contabile - prestazioni comparto edile esettori connessi',
    );
    expect(itExemptReasonLabel('N7')).toContain('art. 74-sexies DPR 633/72');
  });

  test('there is no plain N6 code in the selection', () => {
    expect(itExemptReasonLabel('N6')).toBeNull();
    expect(itExemptReasonLabel(null)).toBeNull();
    expect(itExemptReasonLabel('n1')).toBeNull();
  });
});
