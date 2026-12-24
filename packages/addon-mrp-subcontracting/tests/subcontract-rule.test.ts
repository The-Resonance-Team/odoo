import { describe, expect, test } from 'bun:test';

import { filterMovesToAssign, getStockMovePartnerId, pushPrepareMoveCopyValues } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_rule.py.

describe('subcontracting stock rule', () => {
  // _push_prepare_move_copy_values, stock_rule.py:9-12.
  test('a pushed copy is not a subcontract receipt', () => {
    expect(pushPrepareMoveCopyValues({ isSubcontract: true, locationId: 3n })).toEqual({
      isSubcontract: false,
      locationId: 3n,
    });
  });

  // _get_stock_move_values, stock_rule.py:14-19.
  test('a move to a subcontracted MO gets the subcontractor as partner', () => {
    expect(getStockMovePartnerId({ partnerId: 7n, moveDestRawMaterialSubcontractorId: 8n })).toBe(
      7n,
    );
    expect(getStockMovePartnerId({ partnerId: null, moveDestRawMaterialSubcontractorId: 8n })).toBe(
      8n,
    );
    expect(
      getStockMovePartnerId({ partnerId: null, moveDestRawMaterialSubcontractorId: null }),
    ).toBeNull();
  });

  // _get_moves_to_assign_domain, stock_rule.py:21-23.
  test('subcontract receipts are excluded from assignment', () => {
    expect(
      filterMovesToAssign([
        { id: 1n, isSubcontract: false },
        { id: 2n, isSubcontract: true },
      ]),
    ).toEqual([{ id: 1n, isSubcontract: false }]);
  });
});
