import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { RateRow } from '@odoo/pkg-currency';

import { computeL10nInPriceUnit, l10nInProductTaxes } from '../index';
import type { ProductPriceUnitInput, SaleLinePrice } from '../index';

// Ported from odoo-old/addons/l10n_in_sale_stock/models/stock_move.py:9-35
// on top of l10n_in_stock/models/stock_move.py:9-23 (Odoo 20 @ 67611077d3ee).
// Odoo case: l10n_in_ewaybill_stock/tests/test_ewaybill_stock.py
// test_ewaybill_stock_price_include (5 units at 300, 18% tax included).

const unit: UnitOfMeasure = { id: 1n, factor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12 };

const LINE_CURRENCY = 10n;
const COMPANY_CURRENCY = 20n;
const ROOT = 1n;
const DAY = '2026-06-15';
const rates: RateRow[] = [
  { currency: LINE_CURRENCY, company: null, day: '2026-06-01', rate: 1 },
  { currency: COMPANY_CURRENCY, company: null, day: '2026-06-01', rate: 2 },
];

const tax = (id: number, sequence: number, priceInclude: boolean) => ({
  id,
  sequence,
  priceInclude,
  amountType: 'percent',
});

const saleLine = (overrides: Partial<SaleLinePrice> = {}): SaleLinePrice => ({
  productUomQty: 5,
  priceTotal: 1500,
  priceSubtotal: 1000,
  taxes: [],
  uom: unit,
  currency: LINE_CURRENCY,
  ...overrides,
});

const input = (overrides: Partial<ProductPriceUnitInput> = {}): ProductPriceUnitInput => ({
  saleLine: null,
  moveUom: unit,
  date: DAY,
  companyCurrency: COMPANY_CURRENCY,
  rootCompany: ROOT,
  rateRows: rates,
  basePriceUnit: 7.5,
  ...overrides,
});

describe('computeL10nInPriceUnit (stock_move.py:9-26)', () => {
  test('without a sale line the base implementation decides (:26)', () => {
    expect(computeL10nInPriceUnit(input())).toBe(7.5);
  });

  test('a zero product_uom_qty returns 0.00 (:12,25)', () => {
    expect(computeL10nInPriceUnit(input({ saleLine: saleLine({ productUomQty: 0 }) }))).toBe(0);
  });

  test('a price-included tax selects price_total (:14-17)', () => {
    // Odoo test_ewaybill_stock_price_include: price_total 1500 for 5 units,
    // so the e-waybill price unit is the original 300.
    const line = saleLine({ taxes: [tax(1, 1, true)] });
    expect(computeL10nInPriceUnit(input({ saleLine: line, companyCurrency: LINE_CURRENCY }))).toBe(
      300,
    );
  });

  test('a price-included tax inside a group also selects price_total', () => {
    const line = saleLine({
      taxes: [
        {
          id: 10,
          sequence: 2,
          priceInclude: false,
          amountType: 'group',
          children: [tax(1, 1, true)],
        },
      ],
    });
    expect(computeL10nInPriceUnit(input({ saleLine: line, companyCurrency: LINE_CURRENCY }))).toBe(
      300,
    );
  });

  test("a group's own price_include does not count, only its children", () => {
    const line = saleLine({
      taxes: [
        {
          id: 10,
          sequence: 2,
          priceInclude: true,
          amountType: 'group',
          children: [tax(1, 1, false)],
        },
      ],
    });
    expect(computeL10nInPriceUnit(input({ saleLine: line, companyCurrency: LINE_CURRENCY }))).toBe(
      200,
    );
  });

  test('no price-included tax selects price_subtotal (:16-17)', () => {
    const line = saleLine({ taxes: [tax(1, 1, false)] });
    expect(computeL10nInPriceUnit(input({ saleLine: line, companyCurrency: LINE_CURRENCY }))).toBe(
      200,
    );
  });

  test('the line price is divided by the quantity then converted from line to move UoM (:19)', () => {
    const line = saleLine({ productUomQty: 2, priceSubtotal: 100, taxes: [] });
    expect(
      computeL10nInPriceUnit(
        input({ saleLine: line, moveUom: dozen, companyCurrency: LINE_CURRENCY }),
      ),
    ).toBe(600);
  });

  test('the amount is converted to the company currency (:18-24)', () => {
    const line = saleLine({ productUomQty: 1, priceSubtotal: 100 });
    expect(computeL10nInPriceUnit(input({ saleLine: line }))).toBe(200);
  });

  test('the rate is selected at the move date, ignoring later rates', () => {
    const line = saleLine({ productUomQty: 1, priceSubtotal: 100 });
    const withFutureRate: RateRow[] = [
      ...rates,
      { currency: LINE_CURRENCY, company: null, day: '2026-07-01', rate: 4 },
    ];
    expect(computeL10nInPriceUnit(input({ saleLine: line, rateRows: withFutureRate }))).toBe(200);
  });

  test('the same currency needs no rate and is not rounded', () => {
    const line = saleLine({ productUomQty: 3, priceSubtotal: 10 });
    const result = computeL10nInPriceUnit(
      input({ saleLine: line, companyCurrency: LINE_CURRENCY, rateRows: [] }),
    );
    expect(result).toBe(10 / 3);
    expect(result).not.toBe(3.33);
  });
});

describe('l10nInProductTaxes (stock_move.py:28-35)', () => {
  test('a sale line returns its tax_ids flagged as from an order', () => {
    expect(
      l10nInProductTaxes({ taxes: ['igst_sale_5'] }, { isFromOrder: false, taxes: [] }),
    ).toEqual({ isFromOrder: true, taxes: ['igst_sale_5'] });
  });

  test('a sale line without tax still reports is_from_order True', () => {
    expect(l10nInProductTaxes({ taxes: [] }, { isFromOrder: false, taxes: ['base'] })).toEqual({
      isFromOrder: true,
      taxes: [],
    });
  });

  test('without a sale line the base result is kept', () => {
    const base = { isFromOrder: false, taxes: ['igst_sale_5'] };
    expect(l10nInProductTaxes(null, base)).toBe(base);
  });
});
