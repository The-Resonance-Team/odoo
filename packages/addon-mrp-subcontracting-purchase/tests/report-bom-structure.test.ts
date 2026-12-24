import { describe, expect, test } from 'bun:test';

import { computeSubcontractResupplyAvailability, isBuyRouteForSubcontract } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/report/mrp_report_bom_structure.py:11-23.

describe('isBuyRouteForSubcontract (:11-12)', () => {
  test('disables the buy route for a subcontract BoM', () => {
    expect(isBuyRouteForSubcontract(true, 'subcontract')).toBe(false);
    expect(isBuyRouteForSubcontract(false, 'subcontract')).toBe(false);
  });

  test('keeps super for normal or missing BoMs', () => {
    expect(isBuyRouteForSubcontract(true, 'normal')).toBe(true);
    expect(isBuyRouteForSubcontract(false, 'normal')).toBe(false);
    expect(isBuyRouteForSubcontract(true, null)).toBe(true);
  });
});

describe('computeSubcontractResupplyAvailability (:15-23)', () => {
  const base = {
    routeType: 'subcontract' as string | null,
    superState: 'available',
    superDelay: 4,
    daysToPurchase: 5,
    leadTime: 10,
    manufactureDelay: 3,
  };

  test('adds days to purchase to a delayed subcontract route', () => {
    expect(computeSubcontractResupplyAvailability(base)).toEqual({
      state: 'estimated',
      delay: 9,
      leadTime: 15,
      manufactureDelay: 8,
    });
  });

  test('keeps super when route type is not subcontract or delay is zero', () => {
    expect(computeSubcontractResupplyAvailability({ ...base, routeType: 'buy' })).toEqual({
      state: 'available',
      delay: 4,
      leadTime: 10,
      manufactureDelay: 3,
    });
    expect(computeSubcontractResupplyAvailability({ ...base, superDelay: 0 })).toEqual({
      state: 'available',
      delay: 0,
      leadTime: 10,
      manufactureDelay: 3,
    });
  });
});
