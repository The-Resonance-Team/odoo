// Odoo 20 source: odoo-old/addons/purchase/models/purchase_order.py:32-48
// (_amount_all) and :300-318 (_compute_tax_totals).
import { describe, expect, test } from 'bun:test';

import { computePurchaseOrderAmounts, computePurchaseOrderTaxTotals } from '../index';

import { baseLine, company, currency, tax } from './helpers';

const includedTax = () => tax({ priceIncludeOverride: 'tax_included' });

describe('computePurchaseOrderAmounts (_amount_all, purchase_order.py:33-48)', () => {
  test('one line with an excluded tax', () => {
    expect(computePurchaseOrderAmounts({ lines: [baseLine()], currency, company })).toEqual({
      amountUntaxed: 100,
      amountTax: 10,
      amountTotal: 110,
      amountTotalCc: 110,
    });
  });

  test('several lines with excluded taxes', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 100, quantity: 2 }),
        baseLine({ id: 2, priceUnit: 50, quantity: 1 }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 250,
      amountTax: 25,
      amountTotal: 275,
      amountTotalCc: 275,
    });
  });

  test('one line with an included tax', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [baseLine({ priceUnit: 110, taxes: [includedTax()] })],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 100,
      amountTax: 10,
      amountTotal: 110,
      amountTotalCc: 110,
    });
  });

  test('several lines with included taxes', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 110, taxes: [includedTax()] }),
        baseLine({ id: 2, priceUnit: 220, taxes: [includedTax()] }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 300,
      amountTax: 30,
      amountTotal: 330,
      amountTotalCc: 330,
    });
  });

  test('included and excluded taxes on different lines of one order', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [
        baseLine({ id: 1, priceUnit: 110, taxes: [includedTax()] }),
        baseLine({ id: 2, priceUnit: 100 }),
      ],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 200,
      amountTax: 20,
      amountTotal: 220,
      amountTotalCc: 220,
    });
  });

  test('a discount lowers the taxed base: price_unit * (1 - discount / 100)', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [baseLine({ priceUnit: 100, quantity: 2, discount: 25 })],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 150,
      amountTax: 15,
      amountTotal: 165,
      amountTotalCc: 165,
    });
  });

  test('display lines are not priced', () => {
    const amounts = computePurchaseOrderAmounts({
      lines: [baseLine(), { ...baseLine({ id: 2, priceUnit: 1000 }), displayType: 'line_note' }],
      currency,
      company,
    });
    expect(amounts).toEqual({
      amountUntaxed: 100,
      amountTax: 10,
      amountTotal: 110,
      amountTotalCc: 110,
    });
  });

  test('amount_total_cc is the company-currency total, not the document total', () => {
    // rate = foreign amount per company unit: 2 document currency for 1 company unit.
    const documentCurrency = { id: 2, rounding: 0.01, decimalPlaces: 2 };
    const amounts = computePurchaseOrderAmounts({
      lines: [baseLine({ currency: documentCurrency, rate: 2 })],
      currency: documentCurrency,
      company,
    });
    expect(amounts.amountTotal).toBe(110);
    expect(amounts.amountTotalCc).toBe(55);
  });
});

describe('computePurchaseOrderTaxTotals (_compute_tax_totals, purchase_order.py:301-318)', () => {
  test('the summary carries the untaxed, tax and total amounts and the tax group', () => {
    const summary = computePurchaseOrderTaxTotals({ lines: [baseLine()], currency, company });
    expect(summary.baseAmountCurrency).toBe(100);
    expect(summary.taxAmountCurrency).toBe(10);
    expect(summary.totalAmountCurrency).toBe(110);
    expect(summary.subtotals).toHaveLength(1);
    expect(summary.subtotals[0]!.name).toBe('Untaxed Amount');
    expect(summary.subtotals[0]!.taxGroups[0]!.groupName).toBe('Tax 10%');
  });

  test('an included tax reports the untaxed amount as base', () => {
    const summary = computePurchaseOrderTaxTotals({
      lines: [baseLine({ priceUnit: 110, taxes: [includedTax()] })],
      currency,
      company,
    });
    expect(summary.baseAmountCurrency).toBe(100);
    expect(summary.taxAmountCurrency).toBe(10);
    expect(summary.totalAmountCurrency).toBe(110);
  });
});
