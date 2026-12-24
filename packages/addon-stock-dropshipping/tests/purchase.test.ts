import { describe, expect, test } from 'bun:test';

import {
  assignMoveSequences,
  getAllowedPickingCodes,
  groupPurchaseLinesBySaleOrder,
  isDropshipPickingType,
  prepareReferenceVals,
  shouldSetDestAddress,
  shouldSplitDropshipPicking,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_dropshipping/models/purchase.py.

describe('isDropshipPickingType (_is_dropshipped, :41-43, :92-93)', () => {
  test('only the dropship code is dropshipped', () => {
    expect(isDropshipPickingType('dropship')).toBe(true);
    expect(isDropshipPickingType('outgoing')).toBe(false);
  });

  test('a missing picking type is not dropshipped', () => {
    // :42 picking_type_id and picking_type_id.code == 'dropship'.
    expect(isDropshipPickingType(null)).toBe(false);
  });
});

describe('shouldSetDestAddress (_should_set_dest_address, :45-46)', () => {
  test('a dropship order sets the destination address', () => {
    // Odoo test_dest_address_when_changing_po_to_dropship: the address appears
    // once the picking type is the dropship one.
    expect(shouldSetDestAddress(false, true)).toBe(true);
  });

  test('the base result is kept', () => {
    expect(shouldSetDestAddress(true, false)).toBe(true);
    expect(shouldSetDestAddress(false, false)).toBe(false);
  });
});

describe('getAllowedPickingCodes (_get_allowed_picking_code, :30-32)', () => {
  test('dropship is appended to the base codes', () => {
    expect(getAllowedPickingCodes(['incoming', 'outgoing'])).toEqual([
      'incoming',
      'outgoing',
      'dropship',
    ]);
  });

  test('the base array is not modified', () => {
    const base = ['incoming'];
    getAllowedPickingCodes(base);
    expect(base).toEqual(['incoming']);
  });
});

describe('prepareReferenceVals (_prepare_reference_vals, :34-39)', () => {
  test('a single sale order is linked on the reference', () => {
    // :38-39 Command.link(sale_orders.id).
    expect(prepareReferenceVals({ origin: 'SO1' }, [7n])).toEqual({ origin: 'SO1', saleIds: [7n] });
  });

  test('repeated ids of the same sale order still count as one', () => {
    expect(prepareReferenceVals({}, [7n, 7n])).toEqual({ saleIds: [7n] });
  });

  test('several sale orders leave the reference untouched', () => {
    // :37 len(sale_orders) == 1.
    expect(prepareReferenceVals({ origin: 'x' }, [7n, 8n])).toEqual({ origin: 'x' });
  });

  test('no sale order leaves the reference untouched', () => {
    expect(prepareReferenceVals({ origin: 'x' }, [])).toEqual({ origin: 'x' });
  });
});

describe('shouldSplitDropshipPicking (_create_picking multi_so, :48-57)', () => {
  const input = {
    state: 'purchase',
    pickingTypeCode: 'dropship',
    saleOrderCount: 2,
    hasOpenPicking: false,
    productTypes: ['consu'],
  };

  test('a confirmed dropship order spanning two sale orders is split', () => {
    expect(shouldSplitDropshipPicking(input)).toBe(true);
  });

  test('a done order is still split', () => {
    expect(shouldSplitDropshipPicking({ ...input, state: 'done' })).toBe(true);
  });

  test('a draft order is not split', () => {
    expect(shouldSplitDropshipPicking({ ...input, state: 'draft' })).toBe(false);
  });

  test('a non-dropship picking type is not split', () => {
    expect(shouldSplitDropshipPicking({ ...input, pickingTypeCode: 'incoming' })).toBe(false);
  });

  test('a single sale order is not split', () => {
    expect(shouldSplitDropshipPicking({ ...input, saleOrderCount: 1 })).toBe(false);
  });

  test('an open picking blocks the split', () => {
    // :54 not po.picking_ids.filtered(state not in done/cancel).
    expect(shouldSplitDropshipPicking({ ...input, hasOpenPicking: true })).toBe(false);
  });

  test('no consumable product blocks the split', () => {
    // :55 any(p.type == 'consu').
    expect(shouldSplitDropshipPicking({ ...input, productTypes: ['service', 'product'] })).toBe(
      false,
    );
    expect(shouldSplitDropshipPicking({ ...input, productTypes: ['service', 'consu'] })).toBe(true);
  });
});

describe('groupPurchaseLinesBySaleOrder (:61-65)', () => {
  test('lines are grouped per sale order in first-seen order', () => {
    expect(
      groupPurchaseLinesBySaleOrder([
        { saleOrderId: 2n, name: 'a' },
        { saleOrderId: 1n, name: 'b' },
        { saleOrderId: 2n, name: 'c' },
      ]),
    ).toEqual([
      {
        saleOrderId: 2n,
        lines: [
          { saleOrderId: 2n, name: 'a' },
          { saleOrderId: 2n, name: 'c' },
        ],
      },
      { saleOrderId: 1n, lines: [{ saleOrderId: 1n, name: 'b' }] },
    ]);
  });

  test('no line makes no group', () => {
    expect(groupPurchaseLinesBySaleOrder([])).toEqual([]);
  });
});

describe('assignMoveSequences (:73-74)', () => {
  test('moves are numbered by date, 5 apart', () => {
    expect(
      assignMoveSequences([
        { id: 1n, date: '2026-01-02 00:00:00' },
        { id: 2n, date: '2026-01-01 00:00:00' },
        { id: 3n, date: '2026-01-03 00:00:00' },
      ]),
    ).toEqual([
      { id: 2n, sequence: 5 },
      { id: 1n, sequence: 10 },
      { id: 3n, sequence: 15 },
    ]);
  });

  test('equal dates keep the input order', () => {
    // Python's sorted is stable.
    const date = '2026-01-01 00:00:00';
    expect(
      assignMoveSequences([
        { id: 5n, date },
        { id: 4n, date },
      ]),
    ).toEqual([
      { id: 5n, sequence: 5 },
      { id: 4n, sequence: 10 },
    ]);
  });

  test('the input is not sorted in place', () => {
    const moves = [
      { id: 1n, date: '2026-01-02 00:00:00' },
      { id: 2n, date: '2026-01-01 00:00:00' },
    ];
    assignMoveSequences(moves);
    expect(moves.map((move) => move.id)).toEqual([1n, 2n]);
  });
});
