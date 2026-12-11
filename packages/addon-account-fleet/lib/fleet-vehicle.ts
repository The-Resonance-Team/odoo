// Pure ports of the account_fleet extension of fleet.vehicle.
// Source: odoo-old/addons/account_fleet/models/fleet_vehicle.py (pinned
// 67611077d3ee):
//   _compute_move_ids :13-31
//   action_view_bills :33-44 (out of scope, a window action)
// The access checks, the _read_group and the window action stay in the
// caller: this function only decides the values of one vehicle.

import type { MoveType } from '@odoo/addon-account';

export interface VehicleMoveGroupRow {
  readonly vehicleId: bigint;
  /** `move_id:array_agg` of the group, in its array order. */
  readonly moveIds: readonly bigint[];
}

export interface VehicleMovesValues {
  readonly vehicleId: bigint;
  /** `user.has_group('account.group_account_readonly')`. */
  readonly hasAccountReadonly: boolean;
  /** `user.has_group('account.group_account_invoice')`. */
  readonly hasAccountInvoice: boolean;
  /** The `_read_group` rows: lines of the vehicle, not cancelled, of a purchase move type. */
  readonly rows: readonly VehicleMoveGroupRow[];
}

/** The purchase move types of `get_purchase_types()` (account_move.py:7404-7405). */
export const PURCHASE_MOVE_TYPES: readonly MoveType[] = ['in_invoice', 'in_refund'];

export interface VehicleMoves {
  /** `account_move_ids`, a set command result: null (False) or the move ids in order. */
  readonly accountMoveIds: readonly bigint[] | null;
  readonly billCount: number;
}

/**
 * `_compute_move_ids` (:13-31): without an accounting group the vehicle shows
 * no bill; otherwise the moves of its non-cancelled purchase lines, deduplicated
 * by the recordset, and their count. A vehicle without a row gets an empty set.
 */
export function computeVehicleMoves(values: VehicleMovesValues): VehicleMoves {
  if (!values.hasAccountReadonly && !values.hasAccountInvoice) {
    return { accountMoveIds: null, billCount: 0 };
  }
  const row = values.rows.find((candidate) => candidate.vehicleId === values.vehicleId);
  const moveIds = row ? [...new Set(row.moveIds)] : [];
  return { accountMoveIds: moveIds, billCount: moveIds.length };
}
