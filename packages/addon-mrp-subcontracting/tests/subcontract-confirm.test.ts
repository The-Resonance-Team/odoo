import { describe, expect, test } from 'bun:test';

import {
  pickSubcontractingLocation,
  shouldConvertToSubcontract,
  subcontractConfirmValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_move.py:63-119.

describe('subcontract receipt confirmation', () => {
  // _action_confirm guards, stock_move.py:88-101.
  test('a supplier move with a subcontracting BoM becomes a subcontract receipt', () => {
    const base = {
      locationSrcUsage: 'supplier',
      locationDestUsage: 'internal',
      hasOrigProduction: false,
      hasBom: true,
    };
    expect(shouldConvertToSubcontract(base)).toBe(true);
    expect(shouldConvertToSubcontract({ ...base, locationSrcUsage: 'internal' })).toBe(false);
    expect(shouldConvertToSubcontract({ ...base, locationDestUsage: 'supplier' })).toBe(false);
    expect(shouldConvertToSubcontract({ ...base, hasOrigProduction: true })).toBe(false);
    expect(shouldConvertToSubcontract({ ...base, hasBom: false })).toBe(false);
  });

  // _action_confirm location, stock_move.py:102-111.
  test('the partner subcontracting location wins over the company one', () => {
    expect(pickSubcontractingLocation(7n, 8n)).toBe(7n);
    expect(pickSubcontractingLocation(null, 8n)).toBe(8n);
    expect(pickSubcontractingLocation(null, null)).toBeNull();
  });

  test('the move becomes a subcontract receipt without a production group', () => {
    expect(subcontractConfirmValues(7n)).toEqual({
      productionGroupId: null,
      isSubcontract: true,
      locationId: 7n,
    });
  });
});
