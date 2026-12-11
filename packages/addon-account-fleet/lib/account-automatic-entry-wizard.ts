// Pure port of the account_fleet extension of account.automatic.entry.wizard.
// Source: odoo-old/addons/account_fleet/wizard/account_automatic_entry_wizard.py
// (pinned 67611077d3ee):
//   _get_move_line_dict_vals_change_period :9-14
// The super method and the command tuples stay in the caller: this function
// only decides which generated lines gain the vehicle.
//
// Odoo case: odoo-old/addons/account_fleet/tests/test_account_fleet.py
// test_transfer_wizard_vehicle_info_propagation.

/** One generated move-line command: `(0, 0, values)` with values.account_id and values.vehicle_id. */
export interface GeneratedMoveLineDict {
  readonly accountId: bigint | null;
  readonly vehicleId?: bigint | null;
  readonly [field: string]: unknown;
}

/**
 * `_get_move_line_dict_vals_change_period` (:9-14): when the source line has
 * a vehicle, every generated line on the same account gains it; lines on
 * another account keep their values. Odoo mutates the command dicts in place;
 * the port returns a new array, copying only the changed dicts.
 */
export function planAutomaticEntryVehiclePropagation(input: {
  readonly accountMoveLineVehicleId: bigint | null;
  readonly accountMoveLineAccountId: bigint | null;
  readonly moveLineDictVals: readonly GeneratedMoveLineDict[];
}): GeneratedMoveLineDict[] {
  if (!input.accountMoveLineVehicleId) {
    return [...input.moveLineDictVals];
  }
  return input.moveLineDictVals.map((values) =>
    values.accountId === input.accountMoveLineAccountId
      ? { ...values, vehicleId: input.accountMoveLineVehicleId }
      : values,
  );
}
