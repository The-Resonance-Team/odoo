// Odoo 20 source: odoo-old/addons/sale/models/sale_order_line.py:758-768
// (_compute_pricelist_item_id), :770-807 (_compute_price_unit), :835-850
// (_reset_price_unit), :870-890 (_get_display_price / _get_display_price_ignore_combo),
// :906-913 (_get_pricelist_kwargs), and
// odoo-old/addons/sale/models/product_pricelist_item.py:9-14 (_show_discount).
import { describe, expect, test } from 'bun:test';

import { computePricelistItemPrice } from '@odoo/addon-product';

import { computeSaleLinePricelistItemId, computeSaleLinePriceUnit } from '../index';

import type { PricelistRuleFields } from '@odoo/addon-product';
import type {
  SaleLinePricelistItemIdInput,
  SaleLinePriceUnitInput,
  SalePricelistRuleInput,
} from '../index';

const discountRule: PricelistRuleFields = { computePrice: 'discount', priceDiscount: 10 };
const fixedRule: PricelistRuleFields = { computePrice: 'fixed', fixedPrice: 80 };

/** A quantity-break pricelist: rule 1 below 5 units, rule 2 from 5 units. */
function getProductRule(input: SalePricelistRuleInput): number | null {
  return input.quantity >= 5 ? 2 : 1;
}

const pricelistInput = (overrides: Partial<SaleLinePricelistItemIdInput> = {}) => ({
  productId: 7,
  pricelistId: 4,
  quantity: 1,
  uomId: 3,
  date: '2026-01-01',
  currencyId: 1,
  getProductRule,
  ...overrides,
});

describe('computeSaleLinePricelistItemId (_compute_pricelist_item_id, :759-768)', () => {
  test('no product, a display line or no pricelist gives False (null)', () => {
    expect(computeSaleLinePricelistItemId(pricelistInput({ productId: null }))).toBeNull();
    expect(computeSaleLinePricelistItemId(pricelistInput({ displayType: 'line_note' }))).toBeNull();
    expect(computeSaleLinePricelistItemId(pricelistInput({ pricelistId: null }))).toBeNull();
  });

  test('the rule engine receives _get_pricelist_kwargs with quantity or 1.0', () => {
    const seen: SalePricelistRuleInput[] = [];
    const id = computeSaleLinePricelistItemId(
      pricelistInput({
        quantity: 0,
        getProductRule: (input) => {
          seen.push(input);
          return 1;
        },
      }),
    );
    expect(id).toBe(1);
    expect(seen).toEqual([
      { productId: 7, quantity: 1, uomId: 3, date: '2026-01-01', currencyId: 1 },
    ]);
  });

  test('a quantity change selects another pricelist rule', () => {
    expect(computeSaleLinePricelistItemId(pricelistInput({ quantity: 1 }))).toBe(1);
    expect(computeSaleLinePricelistItemId(pricelistInput({ quantity: 5 }))).toBe(2);
  });
});

const priceUnitInput = (
  overrides: Partial<SaleLinePriceUnitInput> = {},
): SaleLinePriceUnitInput => ({
  hasOrder: true,
  qtyInvoiced: 0,
  reinvoicePolicy: 'order',
  isExpense: false,
  technicalPriceUnit: 90,
  priceUnit: 90,
  currencyRounding: 0.01,
  productId: 7,
  productUomId: 3,
  productUomQty: 5,
  pricelistItem: discountRule,
  pricelistPrice: 90,
  pricelistBasePrice: 100,
  discountFeatureEnabled: true,
  ...overrides,
});

describe('computeSaleLinePriceUnit (_compute_price_unit, :771-807)', () => {
  test('a pricelist price from addon-product becomes the price unit', () => {
    const pricelistPrice = computePricelistItemPrice(fixedRule, { basePrice: 100 });
    expect(pricelistPrice).toBe(80);
    expect(
      computeSaleLinePriceUnit(
        priceUnitInput({
          pricelistItem: fixedRule,
          pricelistPrice,
          technicalPriceUnit: 0,
          priceUnit: 0,
        }),
      ),
    ).toEqual({ priceUnit: 80, technicalPriceUnit: 80 });
  });

  test('the display price is the higher of base and pricelist when a discount shows', () => {
    // _get_display_price_ignore_combo: max(base_price, pricelist_price) (:887-890).
    const result = computeSaleLinePriceUnit(
      priceUnitInput({ pricelistPrice: 90, pricelistBasePrice: 95 }),
    );
    expect(result.priceUnit).toBe(95);
  });

  test('without the discount feature the pricelist price is used as is', () => {
    const result = computeSaleLinePriceUnit(
      priceUnitInput({
        pricelistPrice: 90,
        pricelistBasePrice: 95,
        discountFeatureEnabled: false,
      }),
    );
    expect(result.priceUnit).toBe(90);
  });

  test('a rule with price_round is not a plain discount', () => {
    const result = computeSaleLinePriceUnit(
      priceUnitInput({
        pricelistItem: { ...discountRule, priceRound: 0.01 },
        pricelistPrice: 90,
        pricelistBasePrice: 95,
      }),
    );
    expect(result.priceUnit).toBe(90);
  });

  test('the tax adaptation callback runs on the display price', () => {
    const result = computeSaleLinePriceUnit(
      priceUnitInput({
        pricelistPrice: 110,
        pricelistBasePrice: 110,
        adaptPriceUnit: (price) => price / 1.1,
      }),
    );
    expect(result.priceUnit).toBeCloseTo(100);
    expect(result.technicalPriceUnit).toBeCloseTo(100);
  });

  test('a manual price is kept', () => {
    expect(
      computeSaleLinePriceUnit(priceUnitInput({ technicalPriceUnit: 90, priceUnit: 80 })),
    ).toEqual({ priceUnit: 80, technicalPriceUnit: 90 });
  });

  test('force_price_recomputation resets a manual price', () => {
    expect(
      computeSaleLinePriceUnit(
        priceUnitInput({
          technicalPriceUnit: 90,
          priceUnit: 80,
          forceRecompute: true,
          discountFeatureEnabled: false,
        }),
      ),
    ).toEqual({ priceUnit: 90, technicalPriceUnit: 90 });
  });

  test('a forced recompute keeps a productless manual price', () => {
    expect(
      computeSaleLinePriceUnit(
        priceUnitInput({
          productId: null,
          productUomId: null,
          technicalPriceUnit: 90,
          priceUnit: 80,
          forceRecompute: true,
        }),
      ),
    ).toEqual({ priceUnit: 80, technicalPriceUnit: 90 });
  });

  test('an invoiced line keeps its price', () => {
    expect(computeSaleLinePriceUnit(priceUnitInput({ qtyInvoiced: 1 }))).toEqual({
      priceUnit: 90,
      technicalPriceUnit: 90,
    });
  });

  test('an expense line reinvoiced at cost keeps its price', () => {
    expect(
      computeSaleLinePriceUnit(priceUnitInput({ reinvoicePolicy: 'cost', isExpense: true })),
    ).toEqual({ priceUnit: 90, technicalPriceUnit: 90 });
  });

  test('downpayment, global discount and no order lines are skipped', () => {
    const initial = { technicalPriceUnit: 12, priceUnit: 34 };
    for (const skip of [{ hasOrder: false }, { isDownpayment: true }, { isGlobalDiscount: true }]) {
      expect(computeSaleLinePriceUnit(priceUnitInput({ ...initial, ...skip }))).toEqual({
        priceUnit: 34,
        technicalPriceUnit: 12,
      });
    }
  });

  test('a line without product or uom resets to zero', () => {
    expect(computeSaleLinePriceUnit(priceUnitInput({ productUomId: null }))).toEqual({
      priceUnit: 0,
      technicalPriceUnit: 0,
    });
    expect(computeSaleLinePriceUnit(priceUnitInput({ productId: null }))).toEqual({
      priceUnit: 0,
      technicalPriceUnit: 0,
    });
  });

  test('compare_amounts rounds both sides before comparing', () => {
    // res.currency.compare_amounts: 90.001 and 90.002 are equal at 0.01.
    expect(
      computeSaleLinePriceUnit(
        priceUnitInput({
          technicalPriceUnit: 90.001,
          priceUnit: 90.002,
          pricelistPrice: 95,
          discountFeatureEnabled: false,
        }),
      ),
    ).toEqual({ priceUnit: 95, technicalPriceUnit: 95 });
  });
});
