import { describe, expect, test } from 'bun:test';

import {
  computeSubcontractingResupplyPickingCount,
  filterProductionsWithActivePickingType,
  selectSubcontractingResupplyIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/purchase_order.py:14-30.
// Odoo cases: test_mrp_subcontracting_purchase.py:149-181 (test_count_smart_buttons),
// :311-348 (test_multilevel_subcontracting_manufacturing_chain) and
// :1347-1389 (test_subcontracted_products_single_resupply_picking).

const moves = [
  {
    isSubcontract: true,
    productions: [{ pickingIds: [10n, 11n] }, { pickingIds: [10n] }],
  },
  { isSubcontract: false, productions: [{ pickingIds: [99n] }] },
  { isSubcontract: true, productions: [{ pickingIds: [12n] }] },
];

describe('selectSubcontractingResupplyIds (purchase_order.py:22-25)', () => {
  test('takes distinct resupply pickings of subcontracted moves only', () => {
    expect(selectSubcontractingResupplyIds(moves)).toEqual([10n, 11n, 12n]);
    expect(computeSubcontractingResupplyPickingCount(moves)).toBe(3);
  });

  test('returns an empty list when no move is subcontracted', () => {
    expect(selectSubcontractingResupplyIds([moves[1]])).toEqual([]);
    expect(computeSubcontractingResupplyPickingCount([])).toBe(0);
  });
});

describe('filterProductionsWithActivePickingType (purchase_order.py:27-30)', () => {
  const productions = [
    { id: 1n, pickingTypeActive: true },
    { id: 2n, pickingTypeActive: false },
  ];

  test('excludes archived picking types by default', () => {
    expect(filterProductionsWithActivePickingType(productions)).toEqual([productions[0]]);
  });

  test('keeps all productions when remove_archived_picking_types is false', () => {
    expect(filterProductionsWithActivePickingType(productions, false)).toEqual(productions);
  });
});
