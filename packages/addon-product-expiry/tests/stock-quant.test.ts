import { describe, expect, test } from 'bun:test';

import {
  computeAvailableQuantityWithExpiry,
  computeGs1Barcode,
  computeQuantViewContext,
  computeRemovalStrategyOrder,
} from '../index';

// Odoo 20 source: odoo-old/addons/product_expiry/models/stock_quant.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/product_expiry/tests/test_stock_lot.py (test_no_lot sets a FEFO
// removal strategy, :633-666).

const NOW = '2026-12-17 10:00:00';

describe('computeGs1Barcode (_get_gs1_barcode, :15-22)', () => {
  test('the expiration and best-before dates are prefixed as AI 17 and 15', () => {
    expect(
      computeGs1Barcode({
        useExpirationDate: true,
        expirationDate: '2027-01-05 10:00:00',
        useDate: '2026-12-31 10:00:00',
        barcode: '10LOT42',
      }),
    ).toBe('152612311727010510LOT42');
  });

  test('only the set dates are added and non-expirable products keep the barcode', () => {
    expect(
      computeGs1Barcode({
        useExpirationDate: true,
        expirationDate: null,
        useDate: '2026-12-31 10:00:00',
        barcode: 'X',
      }),
    ).toBe('15261231X');
    expect(
      computeGs1Barcode({
        useExpirationDate: false,
        expirationDate: '2027-01-05 10:00:00',
        useDate: '2026-12-31 10:00:00',
        barcode: 'X',
      }),
    ).toBe('X');
  });
});

describe('computeRemovalStrategyOrder (_get_removal_strategy_order, :24-28)', () => {
  test('FEFO orders by removal date, in date and id', () => {
    expect(computeRemovalStrategyOrder('fefo', 'in_date, id')).toBe('removal_date, in_date, id');
  });

  test('any other strategy uses the super order', () => {
    expect(computeRemovalStrategyOrder('fifo', 'in_date, id')).toBe('in_date, id');
  });
});

describe('computeAvailableQuantityWithExpiry (_compute_available_quantity, :30-36)', () => {
  test('the stock available quantity is on-hand minus reserved', () => {
    expect(
      computeAvailableQuantityWithExpiry({
        quantity: 10,
        reservedQuantity: 4,
        useExpirationDate: true,
        removalDate: '2027-01-01 00:00:00',
        now: NOW,
      }),
    ).toBe(6);
  });

  test('a reached removal date makes the quant unavailable', () => {
    expect(
      computeAvailableQuantityWithExpiry({
        quantity: 10,
        reservedQuantity: 4,
        useExpirationDate: true,
        removalDate: '2026-12-17 09:00:00',
        now: NOW,
      }),
    ).toBe(0);
  });

  test('a non-expirable quant keeps its availability', () => {
    expect(
      computeAvailableQuantityWithExpiry({
        quantity: 10,
        reservedQuantity: 4,
        useExpirationDate: false,
        removalDate: '2026-12-17 09:00:00',
        now: NOW,
      }),
    ).toBe(6);
  });
});

describe('computeQuantViewContext (_set_view_context, :38-42)', () => {
  test('an expirable default product shows the removal date', () => {
    expect(
      computeQuantViewContext({
        hasDefaultProduct: true,
        productUseExpirationDate: true,
        context: { inventory_mode: true },
      }),
    ).toEqual({ inventory_mode: true, show_removal_date: true });
  });

  test('otherwise the context is unchanged', () => {
    expect(
      computeQuantViewContext({
        hasDefaultProduct: true,
        productUseExpirationDate: false,
        context: { inventory_mode: true },
      }),
    ).toEqual({ inventory_mode: true });
  });
});
