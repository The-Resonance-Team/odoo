// Odoo 20 source: odoo-old/addons/sale_stock/models/stock.py (stock.picking,
// stock.rule and stock.move.line extensions).
// Odoo cases: test_sale_stock_multicompany.py (intercompany lot on invoice),
// test_return_order.py (return reason) and test_sale_stock.py (move type).
import { describe, expect, test } from 'bun:test';

import {
  computeCustomMoveFields,
  computePickingMoveType,
  computeSaleId,
  parseReturnReasonId,
  prepareReturnMoveDefaultValues,
  prepareReturnPickingDefaultValues,
  shouldShowLotInInvoice,
} from '../index';

describe('computeSaleId (_compute_sale_id, stock.py:276-282)', () => {
  test('the first sale order of the pickings moves wins', () => {
    expect(computeSaleId([10n, 11n])).toBe(10n);
  });

  test('no sale order means no sale', () => {
    expect(computeSaleId([])).toBeNull();
  });
});

describe('computePickingMoveType (_compute_move_type, stock.py:284-292)', () => {
  test('any direct sale policy makes the picking direct', () => {
    // test_so_delivery_ignores_shipping_policy_from_picking_type
    // (test_sale_stock.py:2070-2080).
    expect(computePickingMoveType(['one', 'direct'])).toBe('direct');
    expect(computePickingMoveType(['one', 'one'])).toBe('one');
  });

  test('no sale order keeps the super() value', () => {
    expect(computePickingMoveType([])).toBeNull();
  });
});

describe('computeCustomMoveFields (_get_custom_move_fields, stock.py:261-265)', () => {
  test('the sale fields are appended', () => {
    expect(computeCustomMoveFields(['product_id'])).toEqual([
      'product_id',
      'sale_line_id',
      'partner_id',
      'sequence',
      'to_refund',
    ]);
  });
});

describe('shouldShowLotInInvoice (_should_show_lot_in_invoice, stock.py:254-256)', () => {
  const base = {
    locationUsage: 'internal',
    locationDestUsage: 'internal',
    hasIntercompanyLocation: false,
  };

  test('a customer location on either side shows the lot', () => {
    expect(shouldShowLotInInvoice({ ...base, locationDestUsage: 'customer' })).toBe(true);
    expect(shouldShowLotInInvoice({ ...base, locationUsage: 'customer' })).toBe(true);
  });

  test('the intercompany location shows the lot', () => {
    // test_intercompany_show_lot_on_invoice (test_sale_stock_multicompany.py:150).
    expect(shouldShowLotInInvoice({ ...base, hasIntercompanyLocation: true })).toBe(true);
  });

  test('an internal transfer without intercompany hides it', () => {
    expect(shouldShowLotInInvoice(base)).toBe(false);
  });
});

describe('parseReturnReasonId (_create_return, stock.py:357-367)', () => {
  test('a digit string naming an existing reason is kept', () => {
    expect(parseReturnReasonId('4', [3n, 4n])).toBe(4n);
  });

  test('missing, non-digit or unknown ids are dropped', () => {
    expect(parseReturnReasonId(null, [4n])).toBeNull();
    expect(parseReturnReasonId('broken', [4n])).toBeNull();
    expect(parseReturnReasonId('9', [4n])).toBeNull();
  });
});

describe('return default values (stock.py:407-418)', () => {
  test('a sale line is carried to the return move', () => {
    expect(prepareReturnMoveDefaultValues(5n)).toEqual({ saleLineId: 5n });
    expect(prepareReturnMoveDefaultValues(null)).toEqual({});
  });

  test('the sale is carried to the return picking', () => {
    expect(prepareReturnPickingDefaultValues(6n)).toEqual({ saleId: 6n });
    expect(prepareReturnPickingDefaultValues(null)).toEqual({});
  });
});
