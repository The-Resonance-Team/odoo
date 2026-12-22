import { describe, expect, test } from 'bun:test';

import { computeLineAmounts, type BoeLineAmountInput } from '@odoo/addon-l10n-in-boe';
import type { TaxInput } from '@odoo/pkg-tax';

const IGST_18: TaxInput = {
  id: 9,
  sequence: 1,
  amount: 18,
  amountType: 'percent',
  includeBaseAmount: false,
};

function amounts(overrides: Partial<BoeLineAmountInput> = {}) {
  return computeLineAmounts({
    assessableValue: 2000,
    customDuty: 500,
    taxIds: [IGST_18.id],
    taxes: [IGST_18],
    roundingMethod: 'round_per_line',
    ...overrides,
  });
}

describe('computeLineAmounts', () => {
  // l10n_in_boe tests/test_l10n_in_boe_flow.py: assessable 2000 + duty 500,
  // 18% IGST -> taxable 2500 and 450 tax (the BOE bill amount_tax vector).
  test('the Odoo flow vector: 2500 taxable and 450 tax for 18% IGST', () => {
    expect(amounts()).toEqual({ taxableAmount: 2500, taxAmount: 450 });
  });

  test('without taxes the tax amount is 0 but the taxable amount is set', () => {
    expect(amounts({ taxIds: [], taxes: [] })).toEqual({ taxableAmount: 2500, taxAmount: 0 });
  });

  test('a zero taxable amount gives no tax', () => {
    expect(amounts({ assessableValue: 0, customDuty: 0 })).toEqual({
      taxableAmount: 0,
      taxAmount: 0,
    });
  });

  test('the taxable amount can be negative', () => {
    expect(amounts({ assessableValue: 100, customDuty: -200, taxIds: [], taxes: [] })).toEqual({
      taxableAmount: -100,
      taxAmount: 0,
    });
  });

  test('a 10% tax on 100 is 10', () => {
    const tax: TaxInput = { ...IGST_18, id: 5, amount: 10 };
    expect(amounts({ assessableValue: 100, customDuty: 0, taxIds: [5], taxes: [tax] })).toEqual({
      taxableAmount: 100,
      taxAmount: 10,
    });
  });
});
