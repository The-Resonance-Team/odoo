import { describe, expect, test } from 'bun:test';

import { computeVehicleMoves, PURCHASE_MOVE_TYPES } from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/models/fleet_vehicle.py
// (pinned 67611077d3ee), _compute_move_ids :13-31. No Odoo unit test covers
// the compute; the expected values are transcribed from the source.

describe('computeVehicleMoves (_compute_move_ids, :13-31)', () => {
  test('the purchase move types are the two vendor document types', () => {
    expect(PURCHASE_MOVE_TYPES).toEqual(['in_invoice', 'in_refund']);
  });

  test('without an accounting group the vehicle shows no bill', () => {
    expect(
      computeVehicleMoves({
        vehicleId: 1n,
        hasAccountReadonly: false,
        hasAccountInvoice: false,
        rows: [{ vehicleId: 1n, moveIds: [5n] }],
      }),
    ).toEqual({ accountMoveIds: null, billCount: 0 });
  });

  test('either accounting group is enough', () => {
    const rows = [{ vehicleId: 1n, moveIds: [5n, 6n] }];
    expect(
      computeVehicleMoves({
        vehicleId: 1n,
        hasAccountReadonly: true,
        hasAccountInvoice: false,
        rows,
      }).billCount,
    ).toBe(2);
    expect(
      computeVehicleMoves({
        vehicleId: 1n,
        hasAccountReadonly: false,
        hasAccountInvoice: true,
        rows,
      }).billCount,
    ).toBe(2);
  });

  test('the moves of the vehicle are deduplicated and counted', () => {
    expect(
      computeVehicleMoves({
        vehicleId: 1n,
        hasAccountReadonly: true,
        hasAccountInvoice: false,
        rows: [
          { vehicleId: 1n, moveIds: [5n, 5n, 6n] },
          { vehicleId: 2n, moveIds: [7n] },
        ],
      }),
    ).toEqual({ accountMoveIds: [5n, 6n], billCount: 2 });
  });

  test('a vehicle without a row gets an empty set', () => {
    expect(
      computeVehicleMoves({
        vehicleId: 3n,
        hasAccountReadonly: true,
        hasAccountInvoice: false,
        rows: [{ vehicleId: 1n, moveIds: [5n] }],
      }),
    ).toEqual({ accountMoveIds: [], billCount: 0 });
  });
});
