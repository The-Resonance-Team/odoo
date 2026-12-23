import { describe, expect, test } from 'bun:test';

import { l10nInDropshipDest, l10nInFiscalPosition } from '@odoo/addon-l10n-in-purchase-stock';

// Ported from odoo-old/addons/l10n_in_purchase_stock/models/stock_picking.py:9-19
// and its tests, odoo-old/addons/l10n_in_purchase_stock/tests/test_purchase_stock_fiscal_position.py:23-41
// (Odoo 20 @ 67611077d3ee).

interface Partner {
  readonly id: bigint;
  readonly name: string;
}

const destination: Partner = { id: 4n, name: 'Dropship customer' };

describe('l10nInFiscalPosition (stock_picking.py:15-19)', () => {
  test('the receipt exposes the fiscal position of its purchase order', () => {
    // test_get_fiscal_position_from_purchase_order (:23-31).
    const fiscalPosition = { id: 3n, name: 'Inter State' };
    const picking = { purchaseOrder: { fiscalPosition } };
    expect(l10nInFiscalPosition(picking.purchaseOrder, null)).toBe(fiscalPosition);
  });

  test('without a purchase order the base implementation decides', () => {
    // test_get_fiscal_position_without_purchase_order (:33-41): base is None.
    expect(l10nInFiscalPosition(null, null)).toBeNull();
    expect(l10nInFiscalPosition(null, 'base position')).toBe('base position');
  });

  test('a purchase order with no fiscal position does not fall back to the base', () => {
    expect(l10nInFiscalPosition({ fiscalPosition: null }, 'base position')).toBeNull();
  });
});

describe('l10nInDropshipDest (stock_picking.py:9-13)', () => {
  test('a purchase order returns its destination address', () => {
    expect(l10nInDropshipDest({ destAddress: destination })).toBe(destination);
  });

  test('a purchase order without a destination address returns False (null)', () => {
    expect(l10nInDropshipDest({ destAddress: null })).toBeNull();
  });

  test('without a purchase order the result is False (null)', () => {
    expect(l10nInDropshipDest(null)).toBeNull();
  });
});
