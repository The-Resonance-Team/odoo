import { describe, expect, test } from 'bun:test';

import { lineAmounts, pricesAndTaxes, type ClCurrencyInfo } from '@odoo/addon-l10n-cl';
import type { TaxInput } from '@odoo/pkg-tax';

const CLP: ClCurrencyInfo = { name: 'CLP', decimalPlaces: 0, rounding: 1 };
const USD: ClCurrencyInfo = { name: 'USD', decimalPlaces: 2, rounding: 0.01 };
const VAT_19: TaxInput = {
  id: 1,
  sequence: 1,
  amount: 19,
  amountType: 'percent',
  includeBaseAmount: false,
};

describe('pricesAndTaxes (account_move_line.py:10-40)', () => {
  const base = {
    priceUnit: 100,
    priceSubtotal: 200,
    quantity: 2,
    discount: null,
    precisionRounding: 0.01,
    roundingMethod: 'round_globally' as const,
    defaultRoundingMethod: 'round_per_line' as const,
  };

  test('with included taxes, the unit price is the tax-included total', () => {
    const values = pricesAndTaxes({
      ...base,
      taxes: [{ siiCode: 14, tax: VAT_19 }],
      includeSii: false,
    });
    expect(values).toEqual({ priceUnit: 119, priceSubtotal: 238, priceNet: 119 });
  });

  test('the discount applies to the unit price and to the taxable base', () => {
    const values = pricesAndTaxes({
      ...base,
      discount: 10,
      taxes: [{ siiCode: 14, tax: VAT_19 }],
      includeSii: false,
    });
    expect(values.priceUnit).toBe(119);
    expect(values.priceSubtotal).toBeCloseTo(214.2, 10);
    expect(values.priceNet).toBeCloseTo(107.1, 10);
  });

  test('without included taxes, the unit price is the untaxed total', () => {
    const values = pricesAndTaxes({
      ...base,
      priceUnit: 50,
      taxes: [{ siiCode: 15, tax: VAT_19 }],
      includeSii: true,
    });
    expect(values).toEqual({ priceUnit: 50, priceSubtotal: 200, priceNet: 50 });
  });

  test('includeSii keeps only SII code 14 taxes', () => {
    const taxes = [
      { siiCode: 14, tax: VAT_19 },
      { siiCode: 15, tax: { ...VAT_19, id: 2, amount: 10 } },
    ];
    // Only the 19% VAT is included: 100 * 1.19.
    expect(pricesAndTaxes({ ...base, taxes, includeSii: true }).priceUnit).toBe(119);
    // Both taxes are included, but neither includes its base amount in the
    // next tax's base: 100 + 19 + 10 = 129 (Odoo compute_all).
    expect(pricesAndTaxes({ ...base, taxes, includeSii: false }).priceUnit).toBe(129);
  });

  test('no taxes at all leaves the unit price untaxed', () => {
    const values = pricesAndTaxes({ ...base, taxes: [], includeSii: false });
    expect(values).toEqual({ priceUnit: 100, priceSubtotal: 200, priceNet: 100 });
  });
});

describe('lineAmounts (account_move_line.py:42-142)', () => {
  const base = {
    displayType: 'product',
    priceSubtotal: 1000,
    balance: 1000,
    priceTotal: 1190,
    priceUnit: 500,
    quantity: 2,
    discount: 0,
    taxIds: [1],
    label: 'Widget',
    lineCurrency: CLP,
    moveCurrency: CLP,
    companyCurrency: CLP,
    invoiceCurrencyRate: null,
    documentTypeIsExport: false,
    documentTypeIsElectronicTicket: false,
  };

  test('a non-product line carries only a zero subtotal', () => {
    expect(lineAmounts({ ...base, displayType: 'tax' })).toEqual({
      kind: 'non_product',
      priceSubtotal: 0,
    });
    expect(lineAmounts({ ...base, displayType: null })).toEqual({
      kind: 'non_product',
      priceSubtotal: 0,
    });
  });

  test('a domestic product line in the company currency', () => {
    expect(lineAmounts(base)).toEqual({
      kind: 'product',
      decimalPlaces: 0,
      priceItem: 500,
      priceItemDocument: 500,
      priceLineDocument: 1000,
      totalDiscount: 0,
      priceSubtotal: 1000,
      exempt: false,
      mainCurrency: CLP,
      lineDescription: 'Widget',
    });
  });

  test('an electronic ticket reports price_total in the document fields', () => {
    const values = lineAmounts({ ...base, documentTypeIsElectronicTicket: true });
    if (values.kind !== 'product') throw new Error('expected a product result');
    expect(values.priceItemDocument).toBe(595);
    expect(values.priceLineDocument).toBe(1190);
    expect(values.priceItem).toBe(500);
  });

  test('a line without taxes is exempt', () => {
    const values = lineAmounts({ ...base, taxIds: [] });
    if (values.kind !== 'product') throw new Error('expected a product result');
    expect(values.exempt).toBe(true);
  });

  test('a 100% discount keeps the stored unit price and discounts the whole line', () => {
    const values = lineAmounts({ ...base, priceSubtotal: 0, discount: 100 });
    if (values.kind !== 'product') throw new Error('expected a product result');
    expect(values.priceItem).toBe(500);
    expect(values.priceItemDocument).toBe(0);
    expect(values.priceLineDocument).toBe(0);
    expect(values.totalDiscount).toBe(1000);
    expect(values.priceSubtotal).toBe(0);
  });

  test('a domestic line in another currency reports the second currency', () => {
    const values = lineAmounts({
      ...base,
      lineCurrency: USD,
      moveCurrency: USD,
      companyCurrency: CLP,
      priceSubtotal: 100,
      balance: 92000,
      quantity: 1,
      invoiceCurrencyRate: 920,
    });
    if (values.kind !== 'product') throw new Error('expected a product result');
    expect(values.mainCurrency).toEqual(CLP);
    expect(values.priceSubtotal).toBe(92000);
    expect(values.secondCurrency).toEqual({
      price: 100,
      currencyName: 'USD',
      conversionRate: 0.0011,
      amountDiscount: 0,
      totalAmount: 100,
      roundCurrency: 2,
    });
    expect(values.lineDescription).toBe('Widget (USD: 100.00 @ 0.00)');
  });

  test('an export line uses the line currency as the main currency', () => {
    const values = lineAmounts({
      ...base,
      documentTypeIsExport: true,
      lineCurrency: USD,
      moveCurrency: USD,
      companyCurrency: CLP,
      priceSubtotal: 100,
      balance: 92000,
      quantity: 1,
      invoiceCurrencyRate: 920,
    });
    if (values.kind !== 'product') throw new Error('expected a product result');
    expect(values.mainCurrency).toEqual(USD);
    expect(values.decimalPlaces).toBe(2);
    expect(values.priceSubtotal).toBe(100);
    expect(values.secondCurrency?.totalAmount).toBe(92000);
    // Export documents do not decorate the label.
    expect(values.lineDescription).toBe('Widget');
  });
});
