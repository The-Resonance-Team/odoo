import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import { computeL10nInPriceUnit, l10nInProductTaxes } from '@odoo/addon-l10n-in-purchase-stock';
import type { ProductPriceUnitInput, PurchaseLinePrice } from '@odoo/addon-l10n-in-purchase-stock';
import type { RateRow } from '@odoo/pkg-currency';

// Ported from odoo-old/addons/l10n_in_purchase_stock/models/stock_move.py:9-35
// on top of l10n_in_stock/models/stock_move.py:9-23 (Odoo 20 @ 67611077d3ee).
// Odoo runs these through the ORM; the rewrite passes the same field values.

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

const purchaseLine = (overrides: Partial<PurchaseLinePrice> = {}): PurchaseLinePrice => ({
  productQty: 1,
  priceTotal: 110,
  priceSubtotal: 100,
  taxes: [],
  uom: unit,
  currency: LINE_CURRENCY,
  ...overrides,
});

const input = (overrides: Partial<ProductPriceUnitInput> = {}): ProductPriceUnitInput => ({
  purchaseLine: null,
  moveUom: unit,
  date: DAY,
  companyCurrency: COMPANY_CURRENCY,
  rootCompany: ROOT,
  rateRows: rates,
  basePriceUnit: 7.5,
  ...overrides,
});

describe('computeL10nInPriceUnit (stock_move.py:9-26)', () => {
  test('without a purchase line the base implementation decides (:26)', () => {
    expect(computeL10nInPriceUnit(input())).toBe(7.5);
  });

  test('a zero product quantity returns 0.00 (:12,25)', () => {
    expect(computeL10nInPriceUnit(input({ purchaseLine: purchaseLine({ productQty: 0 }) }))).toBe(
      0,
    );
  });

  test('a price-included tax selects price_total (:14-17)', () => {
    const line = purchaseLine({ taxes: [tax(1, 1, true)] });
    expect(
      computeL10nInPriceUnit(input({ purchaseLine: line, companyCurrency: LINE_CURRENCY })),
    ).toBe(110);
  });

  test('a price-included tax inside a group also selects price_total', () => {
    const line = purchaseLine({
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
    expect(
      computeL10nInPriceUnit(input({ purchaseLine: line, companyCurrency: LINE_CURRENCY })),
    ).toBe(110);
  });

  test("a group's own price_include does not count, only its children", () => {
    const line = purchaseLine({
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
    expect(
      computeL10nInPriceUnit(input({ purchaseLine: line, companyCurrency: LINE_CURRENCY })),
    ).toBe(100);
  });

  test('no price-included tax selects price_subtotal (:16-17)', () => {
    const line = purchaseLine({ taxes: [tax(1, 1, false)] });
    expect(
      computeL10nInPriceUnit(input({ purchaseLine: line, companyCurrency: LINE_CURRENCY })),
    ).toBe(100);
  });

  test('the line price is divided by product_qty then converted from line to move UoM (:19)', () => {
    const line = purchaseLine({ productQty: 2, priceSubtotal: 100 });
    expect(
      computeL10nInPriceUnit(
        input({ purchaseLine: line, moveUom: dozen, companyCurrency: LINE_CURRENCY }),
      ),
    ).toBe(600);
  });

  test('the amount is converted to the company currency (:18-24)', () => {
    const line = purchaseLine({ priceSubtotal: 100 });
    expect(computeL10nInPriceUnit(input({ purchaseLine: line }))).toBe(200);
  });

  test('the conversion is not rounded (round=False, :23)', () => {
    const line = purchaseLine({ productQty: 3, priceSubtotal: 10 });
    const result = computeL10nInPriceUnit(input({ purchaseLine: line }));
    expect(result).toBe((10 / 3) * 2);
    expect(result).not.toBe(6.67);
  });

  test('rates are selected for the purchase line company and the move date', () => {
    const companyRates: RateRow[] = [
      { currency: LINE_CURRENCY, company: null, day: '2026-01-01', rate: 1 },
      { currency: COMPANY_CURRENCY, company: ROOT, day: '2026-02-01', rate: 4 },
    ];
    const line = purchaseLine({ priceSubtotal: 100 });
    expect(computeL10nInPriceUnit(input({ purchaseLine: line, rateRows: companyRates }))).toBe(400);
    expect(
      computeL10nInPriceUnit(
        input({ purchaseLine: line, rateRows: companyRates, rootCompany: 2n }),
      ),
    ).toBe(100);
  });
});

describe('l10nInProductTaxes (stock_move.py:28-35)', () => {
  const t1 = tax(1, 1, false);
  const t2 = tax(2, 2, false);
  const base = { isFromOrder: false, taxes: [t1] };

  test('a purchase line supplies its taxes, flagged as from an order (:30-34)', () => {
    expect(l10nInProductTaxes({ taxes: [t1, t2] }, base)).toEqual({
      isFromOrder: true,
      taxes: [t1, t2],
    });
  });

  test('an order line with no tax is still from an order', () => {
    expect(l10nInProductTaxes({ taxes: [] }, base)).toEqual({ isFromOrder: true, taxes: [] });
  });

  test('without a purchase line the base result is kept (:35)', () => {
    expect(l10nInProductTaxes(null, base)).toBe(base);
  });
});
