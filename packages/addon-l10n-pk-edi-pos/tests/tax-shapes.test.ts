import { describe, expect, test } from 'bun:test';

import {
  pkGeneratePayload,
  type PkFbrItem,
  type PkPosLine,
  type PkTax,
} from '@odoo/addon-l10n-pk-edi-pos';

import { furtherTax, line, order, product, tax } from './fixtures';

// Mirrors test_generate_json_tax_shapes (tests/test_l10n_pk_edi_pos.py:178-242).
// The FBR rejects an invoice whose TaxRate and TaxCharged disagree with the
// line, so each tax shape is priced exactly.

interface Scenario {
  readonly taxes: readonly PkTax[];
  readonly thirdSchedule?: boolean;
  readonly listPrice?: number;
  readonly qty?: number;
  readonly discount?: number;
  readonly priceUnit?: number;
}

function itemScenario(scenario: Scenario): PkFbrItem {
  const listPrice = scenario.listPrice ?? 100;
  const scenarioProduct = product({
    listPrice,
    isFbr3rdSchedule: scenario.thirdSchedule ?? false,
  });
  const scenarioLine: PkPosLine = line({
    product: scenarioProduct,
    qty: scenario.qty ?? 2,
    priceUnit: scenario.priceUnit ?? listPrice,
    discount: scenario.discount,
    taxes: scenario.taxes,
  });
  return pkGeneratePayload(order({ lines: [scenarioLine] })).Items[0]!;
}

function picked(item: PkFbrItem, keys: readonly (keyof PkFbrItem)[]): Partial<PkFbrItem> {
  return Object.fromEntries(keys.map((key) => [key, item[key]]));
}

const GST_17 = tax(1, 17);

describe('_l10n_pk_edi_pos_line_details tax shapes (models/pos_order.py:220-280)', () => {
  test('further tax is reported apart from the rate', () => {
    const item = itemScenario({ taxes: [GST_17, furtherTax(2, 3)] });
    expect(
      picked(item, ['SaleValue', 'FurtherTax', 'TaxCharged', 'TaxRate', 'TotalAmount']),
    ).toEqual({ SaleValue: 200, FurtherTax: 6, TaxCharged: 34, TaxRate: 17, TotalAmount: 240 });
  });

  test('discount', () => {
    const item = itemScenario({ taxes: [GST_17], discount: 10 });
    expect(picked(item, ['SaleValue', 'Discount', 'TaxCharged', 'TotalAmount'])).toEqual({
      SaleValue: 200,
      Discount: 20,
      TaxCharged: 30.6,
      TotalAmount: 210.6,
    });
  });

  test('discount on a tax-included price', () => {
    const included = tax(3, 17, { priceIncludeOverride: 'tax_included' });
    const item = itemScenario({ taxes: [included], discount: 10 });
    expect(picked(item, ['SaleValue', 'Discount', 'TaxCharged', 'TotalAmount'])).toEqual({
      SaleValue: 170.94,
      Discount: 17.09,
      TaxCharged: 26.15,
      TotalAmount: 180,
    });
  });

  test('3rd schedule prices on the retail price and reports its own invoice type', () => {
    // Odoo's formula tax reads product.lst_price; pkg-tax's document path does
    // not forward product fields, so the same value is inlined in the formula.
    const formula = tax(4, 0, { amountType: 'code', formula: 'quantity * 18' });
    const item = itemScenario({ taxes: [formula], thirdSchedule: true });
    expect(picked(item, ['TaxCharged', 'TaxRate', 'InvoiceType'])).toEqual({
      TaxCharged: 36,
      TaxRate: 18,
      InvoiceType: 11,
    });
  });

  test('3rd schedule keeps the retail rate through a discount', () => {
    const formula = tax(4, 0, { amountType: 'code', formula: 'quantity * 18' });
    const item = itemScenario({ taxes: [formula], thirdSchedule: true, discount: 10 });
    expect(picked(item, ['TaxCharged', 'TaxRate', 'SaleValue', 'Discount', 'TotalAmount'])).toEqual(
      { TaxCharged: 36, TaxRate: 18, SaleValue: 200, Discount: 20, TotalAmount: 216 },
    );
  });

  test('3rd schedule on a tax-included price', () => {
    const formula = tax(5, 0, {
      amountType: 'code',
      formula: 'quantity * (100 * 18 / 118)',
      priceIncludeOverride: 'tax_included',
    });
    const item = itemScenario({ taxes: [formula], thirdSchedule: true });
    expect(picked(item, ['TaxCharged', 'SaleValue', 'TaxRate', 'TotalAmount'])).toEqual({
      TaxCharged: 30.51,
      SaleValue: 169.49,
      TaxRate: 18,
      TotalAmount: 200,
    });
  });

  test('3rd schedule on a tax-included price, discounted', () => {
    const formula = tax(5, 0, {
      amountType: 'code',
      formula: 'quantity * (100 * 18 / 118)',
      priceIncludeOverride: 'tax_included',
    });
    const item = itemScenario({ taxes: [formula], thirdSchedule: true, discount: 10 });
    expect(picked(item, ['TaxCharged', 'TaxRate', 'SaleValue', 'Discount', 'TotalAmount'])).toEqual(
      { TaxCharged: 30.51, TaxRate: 18, SaleValue: 169.49, Discount: 20, TotalAmount: 180 },
    );
  });

  test('a formula tax outside the 3rd schedule derives its rate from the discounted base', () => {
    const formula = tax(4, 0, { amountType: 'code', formula: 'quantity * 18' });
    const item = itemScenario({ taxes: [formula], discount: 10 });
    expect(picked(item, ['TaxCharged', 'TaxRate'])).toEqual({ TaxCharged: 36, TaxRate: 20 });
  });

  test('a derived rate is rounded to two decimals', () => {
    const formula = tax(4, 0, { amountType: 'code', formula: 'quantity * 18' });
    const item = itemScenario({ taxes: [formula], qty: 3, discount: 33.33 });
    expect(item.TaxRate).toBe(27);
  });

  test('a derived rate is not thrown off by a rounding', () => {
    const formula = tax(4, 0, { amountType: 'code', formula: 'quantity * (12.49 * 0.18)' });
    const item = itemScenario({
      taxes: [formula],
      listPrice: 12.49,
      qty: 4,
    });
    expect(picked(item, ['TaxCharged', 'TaxRate'])).toEqual({ TaxCharged: 8.99, TaxRate: 18 });
  });
});
