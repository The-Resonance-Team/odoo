import { describe, expect, test } from 'bun:test';

import { keCurrencyRate, type KeCurrencyRateInput } from '@odoo/addon-l10n-ke-edi-tremol';

// Ported from l10n_ke_edi_tremol/models/account_move.py:180-187.

function input(overrides: Partial<KeCurrencyRateInput> = {}): KeCurrencyRateInput {
  return {
    currencyIsCompanyCurrency: false,
    moveType: 'out_invoice',
    reversedEntry: null,
    amountTotalSigned: -120,
    amountTotal: 100,
    ...overrides,
  };
}

describe('currency rate of _l10n_ke_cu_lines_messages', () => {
  test('company currency uses 1', () => {
    expect(keCurrencyRate(input({ currencyIsCompanyCurrency: true }))).toBe(1);
  });

  test('a refund reuses the original invoice rate', () => {
    expect(
      keCurrencyRate(
        input({
          moveType: 'out_refund',
          reversedEntry: { amountTotalSigned: -150, amountTotal: 100 },
        }),
      ),
    ).toBe(1.5);
  });

  test('otherwise the move signed/total ratio, in absolute value', () => {
    expect(keCurrencyRate(input())).toBe(1.2);
  });

  test('a zero total throws', () => {
    expect(() => keCurrencyRate(input({ amountTotal: 0 }))).toThrow(RangeError);
  });
});
