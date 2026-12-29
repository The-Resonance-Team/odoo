import { describe, expect, test } from 'bun:test';

import {
  applyAlternativeLineMoveDest,
  applyAlternativeStockValues,
} from '@odoo/addon-purchase-alternative-stock';

// Source: odoo-old/addons/purchase_alternative_stock/wizard/
// purchase_alternative_create.py (Odoo 20 @ 67611077d3ee).
describe('_get_alternative_values (:10-17)', () => {
  test('copies picking type and references onto each alternative value', () => {
    const base = [{ partner_id: 1 }, { partner_id: 2 }];
    const result = applyAlternativeStockValues(base, {
      pickingTypeId: 7,
      referenceIds: [10, 11],
    });

    expect(result).toEqual([
      { partner_id: 1, picking_type_id: 7, reference_ids: [10, 11] },
      { partner_id: 2, picking_type_id: 7, reference_ids: [10, 11] },
    ]);
  });

  test('preserves base keys and does not mutate the input', () => {
    const base = [{ partner_id: 1, origin: 'PO001' }];
    const refs = [10];
    const result = applyAlternativeStockValues(base, {
      pickingTypeId: 3,
      referenceIds: refs,
    });

    expect(result[0]).toEqual({
      partner_id: 1,
      origin: 'PO001',
      picking_type_id: 3,
      reference_ids: [10],
    });
    expect(base).toEqual([{ partner_id: 1, origin: 'PO001' }]);
    expect(result[0].reference_ids).not.toBe(refs);
  });

  test('handles a missing picking type and empty references', () => {
    expect(applyAlternativeStockValues([{}], { pickingTypeId: null, referenceIds: [] })).toEqual([
      { picking_type_id: null, reference_ids: [] },
    ]);
  });

  // Odoo test_06 (test_purchase_alternative_stock.py:120-137): the alt PO
  // carries the origin PO's reference_ids after wizard creation.
  test('propagates the origin reference ids (test_06)', () => {
    const result = applyAlternativeStockValues([{ partner_id: 5 }], {
      pickingTypeId: 2,
      referenceIds: [99],
    });
    expect(result[0].reference_ids).toEqual([99]);
  });

  // Odoo test_04 (:15-61): the alt PO copies the origin picking type.
  test('propagates the origin picking type (test_04)', () => {
    const result = applyAlternativeStockValues([{ partner_id: 5 }], {
      pickingTypeId: 42,
      referenceIds: [],
    });
    expect(result[0].picking_type_id).toBe(42);
  });
});

describe('_get_alternative_line_value (:20-24)', () => {
  test('links destination moves when the original line has them', () => {
    expect(applyAlternativeLineMoveDest({ product_id: 1, product_qty: 5 }, [7, 8])).toEqual({
      product_id: 1,
      product_qty: 5,
      move_dest_ids: [7, 8],
    });
  });

  test('returns the base line unchanged when there are no destination moves', () => {
    const base = { product_id: 1, product_qty: 5 };
    const result = applyAlternativeLineMoveDest(base, []);
    expect(result).toEqual({ product_id: 1, product_qty: 5 });
    expect('move_dest_ids' in result).toBe(false);
    expect(result).not.toBe(base);
  });

  test('does not mutate the base line or the ids array', () => {
    const base = { product_id: 1 };
    const ids = [3];
    const result = applyAlternativeLineMoveDest(base, ids) as { move_dest_ids: readonly number[] };
    expect(result.move_dest_ids).toEqual([3]);
    expect(result.move_dest_ids).not.toBe(ids);
    expect(base).toEqual({ product_id: 1 });
  });

  // Odoo test_05 (:63-118): alt PO lines carry move_dest_ids so confirming
  // the alt PO chains the receipt to the original internal move.
  test('copies move_dest_ids for move linking (test_05)', () => {
    const result = applyAlternativeLineMoveDest({ product_id: 9 }, [55]);
    expect((result as { move_dest_ids: readonly number[] }).move_dest_ids).toEqual([55]);
  });
});
