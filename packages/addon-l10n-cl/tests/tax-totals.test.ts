import { describe, expect, test } from 'bun:test';

import { floatReprFloatRound, invoiceTotalsForReport } from '@odoo/addon-l10n-cl';
import type { TaxTotalsSummary, TaxTotalsTaxGroup } from '@odoo/pkg-tax';

const group = (id: number, taxAmountCurrency: number, taxAmount: number): TaxTotalsTaxGroup => ({
  id,
  groupName: `Group ${id}`,
  groupLabel: null,
  involvedTaxIds: [id],
  taxAmountCurrency,
  taxAmount,
  baseAmountCurrency: 100,
  baseAmount: 100,
  displayBaseAmountCurrency: null,
  displayBaseAmount: null,
});

const totals = (): TaxTotalsSummary => ({
  currencyId: 1,
  currencyPd: 2,
  companyCurrencyId: 1,
  companyCurrencyPd: 2,
  hasTaxGroups: true,
  sameTaxBase: true,
  subtotals: [
    {
      name: 'Untaxed Amount',
      baseAmountCurrency: 100,
      baseAmount: 100,
      taxAmountCurrency: 24,
      taxAmount: 24,
      taxGroups: [group(1, 19, 19), group(2, 5, 5)],
    },
  ],
  baseAmountCurrency: 100,
  baseAmount: 100,
  taxAmountCurrency: 24,
  taxAmount: 24,
  totalAmountCurrency: 124,
  totalAmount: 124,
});

const siiCodes = new Map<number, number | null>([
  [1, 14],
  [2, 15],
]);

describe('invoiceTotalsForReport (account_move.py:164-179)', () => {
  test('without SII lines the totals are untouched', () => {
    const input = totals();
    expect(
      invoiceTotalsForReport({
        includeSii: false,
        taxTotals: input,
        siiCodeByTaxGroupId: siiCodes,
      }),
    ).toBe(input);
  });

  test('VAT (SII code 14) groups are excluded and their amounts folded into the base', () => {
    const result = invoiceTotalsForReport({
      includeSii: true,
      taxTotals: totals(),
      siiCodeByTaxGroupId: siiCodes,
    });
    expect(result.subtotals).toHaveLength(1);
    expect(result.subtotals[0]?.taxGroups.map((entry) => entry.id)).toEqual([2]);
    expect(result.subtotals[0]?.baseAmountCurrency).toBe(119);
    expect(result.subtotals[0]?.baseAmount).toBe(119);
    expect(result.subtotals[0]?.taxAmountCurrency).toBe(5);
    expect(result.subtotals[0]?.taxAmount).toBe(5);
    expect(result.baseAmountCurrency).toBe(119);
    expect(result.taxAmountCurrency).toBe(5);
    // total_amount is not adjusted by the exclusion.
    expect(result.totalAmountCurrency).toBe(124);
  });

  test('no group with SII code 14 returns the same summary', () => {
    const input = totals();
    const codes = new Map<number, number | null>([
      [1, 15],
      [2, null],
    ]);
    expect(
      invoiceTotalsForReport({ includeSii: true, taxTotals: input, siiCodeByTaxGroupId: codes }),
    ).toBe(input);
  });
});

describe('floatReprFloatRound (account_move.py:285-286)', () => {
  test('Odoo float_round (half up, binary-safe) then Python digits', () => {
    expect(floatReprFloatRound(2.675, 2)).toBe('2.68');
    expect(floatReprFloatRound(1.005, 2)).toBe('1.01');
    expect(floatReprFloatRound(0, 2)).toBe('0.00');
    expect(floatReprFloatRound(1234.5, 0)).toBe('1235');
    expect(floatReprFloatRound(-2.675, 2)).toBe('-2.68');
  });
});
