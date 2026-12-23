import { describe, expect, test } from 'bun:test';

import {
  checkWithholdingTaxAmountType,
  computeTaxLabel,
  onchangeAmount,
  onchangeIsWithholdingTax,
} from '@odoo/addon-l10n-account-withholding-tax';

describe('onchangeIsWithholdingTax', () => {
  test('turning the flag on forces on-invoice exigibility, tax-excluded prices and a negative amount', () => {
    // models/account_tax.py:29-37.
    expect(onchangeIsWithholdingTax({ amount: 10, isWithholdingTax: true })).toEqual({
      taxExigibility: 'on_invoice',
      priceIncludeOverride: 'tax_excluded',
      amount: -10,
    });
    // -abs() keeps an already negative amount negative.
    expect(onchangeIsWithholdingTax({ amount: -5.5, isWithholdingTax: true }).amount).toBe(-5.5);
  });

  test('turning it off only restores the absolute amount', () => {
    expect(onchangeIsWithholdingTax({ amount: -10, isWithholdingTax: false })).toEqual({
      amount: 10,
    });
    expect(Object.keys(onchangeIsWithholdingTax({ amount: 10, isWithholdingTax: false }))).toEqual([
      'amount',
    ]);
  });
});

describe('onchangeAmount', () => {
  test('a positive amount resets the withholding flag', () => {
    // models/account_tax.py:39-43.
    expect(onchangeAmount(1)).toBe(false);
    expect(onchangeAmount(0)).toBeNull();
    expect(onchangeAmount(-1)).toBeNull();
  });
});

describe('checkWithholdingTaxAmountType', () => {
  test('group and division computations are refused for withholding taxes', () => {
    // models/account_tax.py:45-50, the Odoo UserError message.
    const message =
      "Withholding On Payment taxes cannot use the 'Group of Taxes' or the 'Percentage Tax Included' computations.";
    expect(checkWithholdingTaxAmountType({ isWithholdingTax: true, amountType: 'group' })).toBe(
      message,
    );
    expect(checkWithholdingTaxAmountType({ isWithholdingTax: true, amountType: 'division' })).toBe(
      message,
    );
  });

  test('percent, fixed and non-withholding taxes pass', () => {
    expect(
      checkWithholdingTaxAmountType({ isWithholdingTax: true, amountType: 'percent' }),
    ).toBeNull();
    expect(
      checkWithholdingTaxAmountType({ isWithholdingTax: true, amountType: 'fixed' }),
    ).toBeNull();
    expect(
      checkWithholdingTaxAmountType({ isWithholdingTax: false, amountType: 'group' }),
    ).toBeNull();
  });
});

describe('computeTaxLabel', () => {
  const base = (name: string) => `${name} (base)`;

  test('a withholding tax uses its invoice label with no fallback to the name', () => {
    // models/account_tax.py:56-67.
    expect(
      computeTaxLabel({ isWithholdingTax: true, invoiceLabel: 'WTH 2%', name: '2% WTH' }, base),
    ).toBe('WTH 2%');
    expect(
      computeTaxLabel({ isWithholdingTax: true, invoiceLabel: null, name: '2% WTH' }, base),
    ).toBeNull();
  });

  test('other taxes keep the base label', () => {
    expect(
      computeTaxLabel({ isWithholdingTax: false, invoiceLabel: null, name: 'VAT 15' }, base),
    ).toBe('VAT 15 (base)');
  });
});
