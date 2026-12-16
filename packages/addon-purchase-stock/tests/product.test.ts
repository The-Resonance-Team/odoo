// Odoo 20 source: odoo-old/addons/purchase_stock/models/product.py.
// test_purchase_order_suggest.py covers the suggestion paths;
// test_product_template.py covers the buy route warning; the rest are derived
// from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  adjustToDateForSuggestion,
  computeMonthlyDemandFactor,
  computeSuggestEstimatedPrice,
  computeSuggestedQuantity,
  filterProductsBySuggestedQuantity,
  getBuyRouteWarning,
  getMonthlyDemandRange,
  matchesMonthlyDemandLocation,
} from '../index';

import type { MonthlyDemandMove } from '../index';

describe('getBuyRouteWarning (_onchange_buy_route, product.py:17-32)', () => {
  test('a purchasable product never warns', () => {
    expect(
      getBuyRouteWarning({ purchaseOk: true, originRouteIds: [1n], buyRouteIds: [1n] }),
    ).toBeNull();
  });

  test('a non-purchasable product with an active buy route warns', () => {
    expect(
      getBuyRouteWarning({ purchaseOk: false, originRouteIds: [1n], buyRouteIds: [1n] }),
    ).toEqual({
      title: 'Warning!',
      message: 'This product has the "Buy" route checked but is not purchasable.',
    });
  });

  test('a buy route not on the product does not warn', () => {
    expect(
      getBuyRouteWarning({ purchaseOk: false, originRouteIds: [2n], buyRouteIds: [1n] }),
    ).toBeNull();
  });
});

describe('computeSuggestedQuantity (_compute_suggested_quantity, product.py:44-60)', () => {
  const base = {
    percent: 100,
    days: 7,
    virtualAvailable: 0,
    monthlyDemand: 0,
    qtyAvailable: 0,
    incomingQty: 0,
  };

  test('no basis suggests nothing', () => {
    expect(computeSuggestedQuantity({ ...base, basedOn: null })).toBe(0);
  });

  test('actual demand suggests a share of the negative forecast, rounded up', () => {
    expect(
      computeSuggestedQuantity({
        ...base,
        basedOn: 'actual_demand',
        virtualAvailable: -10,
        percent: 50,
      }),
    ).toBe(5);
    expect(
      computeSuggestedQuantity({
        ...base,
        basedOn: 'actual_demand',
        virtualAvailable: -10.2,
        percent: 100,
      }),
    ).toBe(11);
    expect(
      computeSuggestedQuantity({ ...base, basedOn: 'actual_demand', virtualAvailable: 2 }),
    ).toBe(0);
  });

  test('a period suggests the shortfall of the period demand, minus stock and incoming', () => {
    // test_purchase_order_suggest.py exercises the suggested quantity.
    expect(
      computeSuggestedQuantity({
        ...base,
        basedOn: '30_days',
        monthlyDemand: 100,
        qtyAvailable: 2,
        incomingQty: 1,
      }),
    ).toBe(20);
    expect(computeSuggestedQuantity({ ...base, basedOn: '30_days', monthlyDemand: 0 })).toBe(0);
  });
});

describe('filterProductsBySuggestedQuantity (_search_suggested_quantity, product.py:62-73)', () => {
  const products = [
    { id: 1n, suggestedQty: 0 },
    { id: 2n, suggestedQty: 5 },
    { id: 3n, suggestedQty: 10 },
  ];

  test('the operator filters the products', () => {
    expect(filterProductsBySuggestedQuantity(products, '>=', 5)).toEqual([2n, 3n]);
    expect(filterProductsBySuggestedQuantity(products, '=', 0)).toEqual([1n]);
  });

  test('in and not in are not implemented', () => {
    expect(filterProductsBySuggestedQuantity(products, 'in', 5)).toBeNull();
    expect(filterProductsBySuggestedQuantity(products, 'not in', 5)).toBeNull();
  });
});

describe('computeSuggestEstimatedPrice (_compute_suggest_estimated_price, product.py:75-90)', () => {
  test('the seller discounted price times the suggested quantity', () => {
    expect(
      computeSuggestEstimatedPrice({ suggestedQty: 3, sellerPriceDiscounted: 5, standardPrice: 9 }),
    ).toBe(15);
  });

  test('the standard price is the fallback and no suggestion gives zero', () => {
    expect(
      computeSuggestEstimatedPrice({
        suggestedQty: 3,
        sellerPriceDiscounted: null,
        standardPrice: 9,
      }),
    ).toBe(27);
    expect(
      computeSuggestEstimatedPrice({ suggestedQty: 0, sellerPriceDiscounted: 5, standardPrice: 9 }),
    ).toBe(0);
  });
});

describe('adjustToDateForSuggestion (_compute_quantities_dict, product.py:95-106)', () => {
  test('a suggestion period extends the horizon to now plus the days', () => {
    expect(
      adjustToDateForSuggestion({
        hasSuggestBasedOn: true,
        hasSuggestDays: true,
        suggestDays: 7,
        now: new Date('2026-01-01T00:00:00Z'),
        toDate: new Date('2026-01-02T00:00:00Z'),
      }),
    ).toEqual(new Date('2026-01-08T00:00:00Z'));
  });

  test('otherwise the given date is kept', () => {
    const toDate = new Date('2026-01-02T00:00:00Z');
    expect(
      adjustToDateForSuggestion({
        hasSuggestBasedOn: false,
        hasSuggestDays: true,
        suggestDays: 7,
        now: new Date('2026-01-01T00:00:00Z'),
        toDate,
      }),
    ).toEqual(toDate);
  });
});

describe('getMonthlyDemandRange (_get_monthly_demand_range, product.py:221-247)', () => {
  const now = new Date('2026-06-15T12:00:00Z');

  test('the default is the last 30 days', () => {
    expect(getMonthlyDemandRange(null, now).start).toEqual(new Date('2026-05-16T12:00:00Z'));
    expect(getMonthlyDemandRange('actual_demand', now).start).toEqual(
      new Date('2026-05-16T12:00:00Z'),
    );
  });

  test('a week and three months are relative', () => {
    expect(getMonthlyDemandRange('one_week', now).start).toEqual(new Date('2026-06-08T12:00:00Z'));
    expect(getMonthlyDemandRange('three_months', now).start).toEqual(
      new Date('2026-03-15T12:00:00Z'),
    );
  });

  test('a named month of last year spans one month, the quarter spans three', () => {
    expect(getMonthlyDemandRange('last_year_m_plus_1', now)).toEqual({
      start: new Date('2025-07-01T00:00:00Z'),
      limit: new Date('2025-08-01T00:00:00Z'),
    });
    expect(getMonthlyDemandRange('last_year_quarter', now)).toEqual({
      start: new Date('2025-06-01T00:00:00Z'),
      limit: new Date('2025-09-01T00:00:00Z'),
    });
  });
});

describe('computeMonthlyDemandFactor (_compute_monthly_demand, product.py:127-133)', () => {
  test('the period factor converts to a month', () => {
    expect(computeMonthlyDemandFactor('one_year')).toBe(12);
    expect(computeMonthlyDemandFactor('three_months')).toBe(3);
    expect(computeMonthlyDemandFactor('last_year_quarter')).toBe(3);
    expect(computeMonthlyDemandFactor('one_week')).toBe(7 / (365.25 / 12));
    expect(computeMonthlyDemandFactor('30_days')).toBe(1);
  });
});

describe('matchesMonthlyDemandLocation (_get_monthly_demand_moves_location_domain, product.py:137-162)', () => {
  const move = (overrides: Partial<MonthlyDemandMove> = {}): MonthlyDemandMove => ({
    productId: 1n,
    productQty: 1,
    date: new Date('2026-01-01T00:00:00Z'),
    state: 'done',
    locationWarehouseId: 1n,
    locationDestUsage: 'customer',
    locationDestWarehouseId: null,
    forecastedLocationUsage: null,
    forecastedLocationWarehouseId: null,
    hasMoveDestIds: false,
    ...overrides,
  });

  test('without warehouse a delivery, production or transit counts', () => {
    expect(matchesMonthlyDemandLocation({ warehouseId: null, move: move() })).toBe(true);
    expect(
      matchesMonthlyDemandLocation({
        warehouseId: null,
        move: move({ locationDestUsage: 'internal' }),
      }),
    ).toBe(false);
  });

  test('without warehouse a forecast to the customer without destination move counts', () => {
    expect(
      matchesMonthlyDemandLocation({
        warehouseId: null,
        move: move({ locationDestUsage: 'internal', forecastedLocationUsage: 'customer' }),
      }),
    ).toBe(true);
    expect(
      matchesMonthlyDemandLocation({
        warehouseId: null,
        move: move({
          locationDestUsage: 'internal',
          forecastedLocationUsage: 'customer',
          hasMoveDestIds: true,
        }),
      }),
    ).toBe(false);
  });

  test('with warehouse the move must leave it and not end in inventory or at a supplier', () => {
    expect(matchesMonthlyDemandLocation({ warehouseId: 1n, move: move() })).toBe(true);
    expect(
      matchesMonthlyDemandLocation({
        warehouseId: 1n,
        move: move({ locationWarehouseId: 2n }),
      }),
    ).toBe(false);
    expect(
      matchesMonthlyDemandLocation({
        warehouseId: 1n,
        move: move({ locationDestUsage: 'inventory' }),
      }),
    ).toBe(false);
  });
});
