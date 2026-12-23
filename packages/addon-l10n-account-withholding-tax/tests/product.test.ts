import { describe, expect, test } from 'bun:test';

import { constructTaxString } from '@odoo/addon-l10n-account-withholding-tax';

import { company, currency, tax, withholdingTax } from './fixtures';

const formatAmount = (amount: number) => amount.toFixed(2);

describe('constructTaxString', () => {
  // models/product_template.py:13-64.
  test('a tax that changes the total is listed as included', () => {
    expect(
      constructTaxString({
        price: 100,
        taxes: [tax({ id: 8, amount: 15 })],
        currency: currency(1),
        company: company(),
        formatAmount,
      }),
    ).toMatchObject({
      included: 115,
      excluded: 100,
      withheldAmount: 0,
      parts: ['115.00 Incl. Taxes'],
      taxString: '(= 115.00 Incl. Taxes)',
    });
  });

  test('a withholding tax is listed as withheld, not as included', () => {
    const result = constructTaxString({
      price: 100,
      taxes: [
        tax({ id: 8, amount: 15, includeBaseAmount: true, sequence: 1 }),
        withholdingTax({ id: 9, amount: -10, includeBaseAmount: true, sequence: 2 }),
      ],
      currency: currency(1),
      company: company(),
      formatAmount,
    });
    expect(result.included).toBe(103.5);
    expect(result.excluded).toBe(100);
    expect(result.withheldAmount).toBe(11.5);
    expect(result.taxString).toBe('(= 103.50 Incl. Taxes, 11.50 Tax Withheld)');
  });

  test('no tax gives an empty string', () => {
    expect(
      constructTaxString({
        price: 100,
        taxes: [],
        currency: currency(1),
        company: company(),
        formatAmount,
      }).taxString,
    ).toBe(' ');
  });

  test('a price-included tax only lists the excluded total', () => {
    expect(
      constructTaxString({
        price: 100,
        taxes: [tax({ id: 8, amount: 15, priceIncludeOverride: 'tax_included' })],
        currency: currency(1),
        company: company(),
        formatAmount,
      }).taxString,
    ).toBe('(= 86.96 Excl. Taxes)');
  });
});
