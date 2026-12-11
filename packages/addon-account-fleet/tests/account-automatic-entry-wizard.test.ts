import { describe, expect, test } from 'bun:test';

import { planAutomaticEntryVehiclePropagation } from '../index';

// Odoo 20 source: odoo-old/addons/account_fleet/wizard/
// account_automatic_entry_wizard.py (pinned 67611077d3ee),
// _get_move_line_dict_vals_change_period :9-14. Odoo case:
// addons/account_fleet/tests/test_account_fleet.py
// test_transfer_wizard_vehicle_info_propagation asserts the resulting
// transfer move's expense-account lines carry the original vehicle.

describe('planAutomaticEntryVehiclePropagation (_get_move_line_dict_vals_change_period, :9-14)', () => {
  test('the generated lines on the source account gain the vehicle', () => {
    expect(
      planAutomaticEntryVehiclePropagation({
        accountMoveLineVehicleId: 7n,
        accountMoveLineAccountId: 1n,
        moveLineDictVals: [
          { accountId: 1n, balance: 10 },
          { accountId: 2n, balance: -10 },
        ],
      }),
    ).toEqual([
      { accountId: 1n, balance: 10, vehicleId: 7n },
      { accountId: 2n, balance: -10 },
    ]);
  });

  test('a line without a vehicle leaves the generated lines alone', () => {
    expect(
      planAutomaticEntryVehiclePropagation({
        accountMoveLineVehicleId: null,
        accountMoveLineAccountId: 1n,
        moveLineDictVals: [{ accountId: 1n, balance: 10 }],
      }),
    ).toEqual([{ accountId: 1n, balance: 10 }]);
  });

  test('an existing vehicle on a generated line is overwritten on the same account', () => {
    expect(
      planAutomaticEntryVehiclePropagation({
        accountMoveLineVehicleId: 7n,
        accountMoveLineAccountId: 1n,
        moveLineDictVals: [{ accountId: 1n, vehicleId: 8n }],
      }),
    ).toEqual([{ accountId: 1n, vehicleId: 7n }]);
  });

  test('the input values are not mutated', () => {
    const values = [{ accountId: 1n }];
    planAutomaticEntryVehiclePropagation({
      accountMoveLineVehicleId: 7n,
      accountMoveLineAccountId: 1n,
      moveLineDictVals: values,
    });
    expect(values).toEqual([{ accountId: 1n }]);
  });
});
