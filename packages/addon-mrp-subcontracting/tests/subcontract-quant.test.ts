import { describe, expect, test } from 'bun:test';

import { searchIsSubcontractQuantDomain } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_quant.py.

describe('quant is_subcontract search', () => {
  // _search_is_subcontract, stock_quant.py:12-17.
  test('only the in operator returns a location domain', () => {
    expect(searchIsSubcontractQuantDomain('in', [4n, 5n])).toEqual([
      ['location_id', 'in', [4n, 5n]],
    ]);
    expect(searchIsSubcontractQuantDomain('=', [4n])).toBeNull();
    expect(searchIsSubcontractQuantDomain('not in', [4n])).toBeNull();
  });
});
