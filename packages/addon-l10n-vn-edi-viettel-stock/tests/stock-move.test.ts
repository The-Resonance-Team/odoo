import { describe, expect, test } from 'bun:test';

import { computeTotalPrice, computeUnitPrice } from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_move.py
// (_compute_l10n_vn_edi_unit_price :20-24, _compute_l10n_vn_edi_total_price :26-30).

describe('computeUnitPrice', () => {
  test('an unset price takes the product sales price', () => {
    expect(computeUnitPrice(0, 500_000)).toBe(500_000);
  });

  test('a manually set price is kept', () => {
    expect(computeUnitPrice(120, 500_000)).toBe(120);
  });

  test('no product means 0', () => {
    expect(computeUnitPrice(0, null)).toBe(0);
  });
});

describe('computeTotalPrice', () => {
  test('a draft move uses the demand', () => {
    expect(
      computeTotalPrice({ unitPrice: 10, productUomQty: 5, quantity: 3, state: 'draft' }),
    ).toBe(50);
  });

  test('any other state uses the quantity', () => {
    expect(
      computeTotalPrice({ unitPrice: 10, productUomQty: 5, quantity: 3, state: 'assigned' }),
    ).toBe(30);
  });
});
