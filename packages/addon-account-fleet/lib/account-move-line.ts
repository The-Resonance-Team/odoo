// Pure ports of the account_fleet extension of account.move.line.
// Source: odoo-old/addons/account_fleet/models/account_move.py (pinned
// 67611077d3ee), the AccountMoveLine class:
//   _compute_need_vehicle                    :91-94
//   _get_extra_query_base_tax_line_mapping   :96-105
//   _get_query_tax_details_aml_fields        :107-109
//   _prepare_fleet_log_service              :111-119
//   write                                   :121-124
//   unlink                                  :126-128
// The ORM reads, the SQL query assembly, the unlink and the writes stay in
// the caller: these functions only decide values.

import { isTruthyId } from './shared';

// ---------------------------------------------------------------------------
// _compute_need_vehicle (:91-94)
// ---------------------------------------------------------------------------

/**
 * `_compute_need_vehicle` (:91-94): a line on a vehicle-requiring account
 * needs a vehicle. Odoo assigns `account_id.is_vehicle_account`, which is
 * False when unset or when the account is empty.
 */
export function computeNeedVehicle(isVehicleAccount: boolean | null): boolean {
  return isVehicleAccount ?? false;
}

// ---------------------------------------------------------------------------
// _get_extra_query_base_tax_line_mapping (:96-105)
// ---------------------------------------------------------------------------

/**
 * `_get_extra_query_base_tax_line_mapping` (:96-105): the extra SQL condition
 * matching tax lines to base lines. Both sides keep their own vehicle only
 * when both are set; a tax line without a vehicle matches every base line.
 * SQL three-valued logic: a NULL base vehicle equals neither a NULL nor a set
 * tax vehicle. The port returns the condition as a predicate over joined
 * rows; the caller still appends it to the query.
 */
export function matchesBaseTaxLineVehicle(
  baseLineVehicleId: bigint | null,
  taxLineVehicleId: bigint | null,
): boolean {
  if (!isTruthyId(taxLineVehicleId)) {
    return true;
  }
  return baseLineVehicleId === taxLineVehicleId;
}

/** `_get_query_tax_details_aml_fields` (:107-109): the super fields plus vehicle_id. */
export function getQueryTaxDetailsAmlFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'vehicle_id'];
}

// ---------------------------------------------------------------------------
// write (:121-124) and unlink (:126-128)
// ---------------------------------------------------------------------------

/**
 * `write` (:121-124): clearing the vehicle of a line deletes its linked
 * services first. Returns the services to unlink (with the
 * ignore_linked_bill_constraint context in Odoo); an absent key, or any other
 * value, unlinks nothing. Python truthiness: 0 and null are empty.
 */
export function selectServicesToUnlinkOnWrite(
  vals: { readonly vehicle_id?: bigint | null; readonly [field: string]: unknown },
  serviceIds: readonly bigint[],
): readonly bigint[] {
  if ('vehicle_id' in vals && !isTruthyId(vals.vehicle_id)) {
    return serviceIds;
  }
  return [];
}

/** `unlink` (:126-128): unlinking a line always deletes its linked services first. */
export function selectServicesToUnlinkOnUnlink(serviceIds: readonly bigint[]): readonly bigint[] {
  return serviceIds;
}
