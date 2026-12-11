// Pure ports of the account_fleet extension of fleet.vehicle.log.services.
// Source: odoo-old/addons/account_fleet/models/fleet_vehicle_log_services.py
// (pinned 67611077d3ee):
//   _compute_vehicle_id       :17-23
//   _inverse_amount           :25-27
//   _compute_amount           :29-32
//   _unlink_if_no_linked_bill :74-79
// The window actions (:34-43, :45-72) are views and stay out of scope; the
// writes and the unlink stay in the caller.

/**
 * `_compute_vehicle_id` (:17-23): a service linked to a bill line with a
 * vehicle takes it; otherwise the required vehicle stays as it is (the
 * compute never empties it).
 */
export function computeServiceVehicleId(
  accountMoveLineVehicleId: bigint | null,
  currentVehicleId: bigint | null,
): bigint | null {
  if (!accountMoveLineVehicleId) {
    return currentVehicleId;
  }
  return accountMoveLineVehicleId;
}

export const SERVICE_AMOUNT_LINKED_MESSAGE =
  'You cannot modify the amount of services linked to a journal item. Do it on the related accounting entry instead.';

/**
 * `_inverse_amount` (:25-27): the amount of a linked service cannot be
 * modified. Returns the UserError message, or null when the write is allowed.
 */
export function checkServiceAmountInverse(
  accountMoveLineIds: readonly (bigint | null)[],
): string | null {
  return accountMoveLineIds.some((id) => id) ? SERVICE_AMOUNT_LINKED_MESSAGE : null;
}

/**
 * `_compute_amount` (:29-32): the amount is the debit of the linked bill line,
 * 0 without a link (an empty recordset's field is False, which is 0 here).
 */
export function computeServiceAmount(accountMoveLineDebit: number | null): number {
  return accountMoveLineDebit ?? 0;
}

export const SERVICE_DELETE_LINKED_MESSAGE =
  'You cannot delete log services records because one or more of them were bill created.';

/**
 * `_unlink_if_no_linked_bill` (:74-79): a service linked to a bill line cannot
 * be deleted unless the ignore_linked_bill_constraint context is set. Returns
 * the UserError message, or null when the unlink is allowed.
 */
export function checkServiceUnlink(
  accountMoveLineIds: readonly (bigint | null)[],
  ignoreLinkedBillConstraint: boolean,
): string | null {
  if (ignoreLinkedBillConstraint) {
    return null;
  }
  return accountMoveLineIds.some((id) => id) ? SERVICE_DELETE_LINKED_MESSAGE : null;
}
