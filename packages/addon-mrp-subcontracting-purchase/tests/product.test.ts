import { describe, expect, test } from 'bun:test';

import { buildMonthlyDemandMovesLocationDomain, isLastPoFallbackApplicable } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/product_product.py:10-26.
// Odoo case: test_mrp_subcontracting_purchase.py:1403-1427
// (test_monthly_demand_subcontracting_resupply).

describe('isLastPoFallbackApplicable (product_product.py:10-14)', () => {
  test('disables the fallback when subcontractor ids are in the params', () => {
    expect(isLastPoFallbackApplicable({ subcontractorIds: [1n] }, true)).toBe(false);
    expect(isLastPoFallbackApplicable({ subcontractorIds: [] }, true)).toBe(true);
  });

  test('defers to super without params or subcontractor ids', () => {
    expect(isLastPoFallbackApplicable(false, true)).toBe(true);
    expect(isLastPoFallbackApplicable({ partnerId: 5n }, false)).toBe(false);
    expect(isLastPoFallbackApplicable({ subcontractorIds: [1n] }, false)).toBe(false);
  });
});

describe('buildMonthlyDemandMovesLocationDomain (product_product.py:16-26)', () => {
  test('ORs subcontracting destinations with the base domain and excludes subcontracting origins', () => {
    const base = [{ field: 'location_dest_id', operator: '=', value: 3n }];
    expect(
      buildMonthlyDemandMovesLocationDomain({
        baseDomain: base,
        subcontractingLocationIds: [8n, 9n],
      }),
    ).toEqual({
      op: 'and',
      operands: [
        {
          op: 'or',
          operands: [base, [{ field: 'location_dest_id', operator: 'in', value: [8n, 9n] }]],
        },
        [{ field: 'location_id', operator: 'not in', value: [8n, 9n] }],
      ],
    });
  });

  test('keeps an empty subcontracting location set as empty leaf values', () => {
    expect(
      buildMonthlyDemandMovesLocationDomain({ baseDomain: [], subcontractingLocationIds: [] }),
    ).toEqual({
      op: 'and',
      operands: [
        { op: 'or', operands: [[], [{ field: 'location_dest_id', operator: 'in', value: [] }]] },
        [{ field: 'location_id', operator: 'not in', value: [] }],
      ],
    });
  });
});
