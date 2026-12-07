// Odoo 20 source: odoo-old/addons/sale/models/sale_order.py:726-741
// (_compute_amounts) and :1182-1194 (_compute_tax_totals).
import { describe, expect, test } from 'bun:test';

import { computeSaleOrderAmounts, computeSaleOrderTaxTotals } from '../index';

import { baseLine, company, currency, tax } from './helpers';

const includedTax = () => tax({ priceIncludeOverride: 'tax_included' });

describe('computeSaleOrderAmounts (_compute_amounts, sale_order.py:726-741)', () => {
  test('one line with an excluded tax', () => {
    expect(computeSaleOrderAmounts({ lines: [baseLine()], currency, company })).toEqual({
      amountUntaxed: 100,
      amountTax: 10,
      amountTotal: 110,
    });
  });

  test('several lines with excluded taxes', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 100, quantity: 2 }),
        baseLine({ id: 2, priceUnit: 50, quantity: 1 }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 250, amountTax: 25, amountTotal: 275 });
  });

  test('one line with an included tax', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [baseLine({ priceUnit: 110, taxes: [includedTax()] })],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 100, amountTax: 10, amountTotal: 110 });
  });

  test('several lines with included taxes', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 110, taxes: [includedTax()] }),
        baseLine({ id: 2, priceUnit: 220, taxes: [includedTax()] }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 300, amountTax: 30, amountTotal: 330 });
  });

  test('included and excluded taxes on different lines of one order', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 110, taxes: [includedTax()] }),
        baseLine({ id: 2, priceUnit: 100 }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 200, amountTax: 20, amountTotal: 220 });
  });

  test('a discount lowers the taxed base: price_unit * (1 - discount / 100)', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [baseLine({ priceUnit: 100, quantity: 2, discount: 25 })],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 150, amountTax: 15, amountTotal: 165 });
  });

  test('display lines are not priced (_get_priced_lines, sale_order.py:722-723)', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [baseLine(), { ...baseLine({ id: 2, priceUnit: 1000 }), displayType: 'line_note' }],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 100, amountTax: 10, amountTotal: 110 });
  });

  test('early payment discount base lines are added to the computation', () => {
    const amounts = computeSaleOrderAmounts({
      lines: [baseLine()],
      earlyPaymentDiscountLines: [baseLine({ id: 2, priceUnit: -10 })],
      currency,
      company,
    });
    expect(amounts).toEqual({ amountUntaxed: 90, amountTax: 9, amountTotal: 99 });
  });
});

describe('computeSaleOrderTaxTotals (_compute_tax_totals, sale_order.py:1182-1194)', () => {
  test('the summary carries the untaxed, tax and total amounts and the tax group', () => {
    const summary = computeSaleOrderTaxTotals({ lines: [baseLine()], currency, company });
    expect(summary.baseAmountCurrency).toBe(100);
    expect(summary.taxAmountCurrency).toBe(10);
    expect(summary.totalAmountCurrency).toBe(110);
    expect(summary.subtotals).toHaveLength(1);
    expect(summary.subtotals[0]!.name).toBe('Untaxed Amount');
    expect(summary.subtotals[0]!.taxGroups[0]!.groupName).toBe('Tax 10%');
  });

  test('an included tax reports the untaxed amount as base', () => {
    const summary = computeSaleOrderTaxTotals({
      lines: [baseLine({ priceUnit: 110, taxes: [includedTax()] })],
      currency,
      company,
    });
    expect(summary.baseAmountCurrency).toBe(100);
    expect(summary.taxAmountCurrency).toBe(10);
    expect(summary.totalAmountCurrency).toBe(110);
  });
});
