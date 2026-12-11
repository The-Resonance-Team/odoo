// Pure ports of the account_fleet extension of account.tax.
// Source: odoo-old/addons/account_fleet/models/account_tax.py (pinned
// 67611077d3ee):
//   _prepare_base_line_for_taxes_computation          :7-11
//   _prepare_tax_line_for_taxes_computation           :13-17
//   _prepare_base_line_grouping_key                  :19-23
//   _prepare_base_line_tax_repartition_grouping_key  :25-29
//   _prepare_tax_line_repartition_grouping_key       :31-35
// Every method extends a super() implementation: the port takes the super
// result as an input and returns it with the vehicle field added. The record
// reads and the grouping-key encoding stay in the caller (pkg-tax encodes
// the key fields). An unset many2one is Odoo False, represented as null like
// pkg-tax's key ids.

/** `kwargs` of the tax prep methods: only vehicle_id is read. */
export interface VehicleExtraValues {
  readonly vehicleId?: bigint | null;
}

/** A record or dict the tax prep methods read: only vehicle_id is read. */
export interface VehicleRecord {
  readonly vehicleId?: bigint | null;
}

/**
 * `_get_base_line_field_value_from_record(record, 'vehicle_id', kwargs, fallback)`
 * (account_tax.py:1563-1585, odoo-old/addons/account/models/): an explicit
 * extra value wins, even when empty (`extra_values[field] or fallback`), then
 * the record field, then the fallback (an empty recordset, so null). `_origin`
 * is the caller's: it passes the stored value of a new record.
 */
export function computeBaseLineFieldVehicleId(
  record: VehicleRecord | null,
  extraValues: VehicleExtraValues,
): bigint | null {
  if ('vehicleId' in extraValues) {
    return isTruthyId(extraValues.vehicleId) ? extraValues.vehicleId : null;
  }
  if (record && 'vehicleId' in record) {
    return isTruthyId(record.vehicleId) ? record.vehicleId : null;
  }
  return null;
}

/** Python truthiness of a record id: an empty recordset (null) or 0 is False. */
function isTruthyId(id: bigint | null | undefined): id is bigint {
  return id !== null && id !== undefined && id !== 0n;
}

/**
 * `_prepare_base_line_for_taxes_computation` (:7-11): the super base line
 * gains the vehicle of the record or of the extra values.
 */
export function prepareBaseLineVehicleId<T extends object>(
  results: T,
  record: VehicleRecord | null,
  extraValues: VehicleExtraValues = {},
): T & { readonly vehicleId: bigint | null } {
  return { ...results, vehicleId: computeBaseLineFieldVehicleId(record, extraValues) };
}

/**
 * `_prepare_tax_line_for_taxes_computation` (:13-17): the same vehicle read
 * for a tax line.
 */
export function prepareTaxLineVehicleId<T extends object>(
  results: T,
  record: VehicleRecord | null,
  extraValues: VehicleExtraValues = {},
): T & { readonly vehicleId: bigint | null } {
  return { ...results, vehicleId: computeBaseLineFieldVehicleId(record, extraValues) };
}

/**
 * `_prepare_base_line_grouping_key` (:19-23): the super key gains the vehicle
 * id of the base line (Odoo writes `base_line['vehicle_id'].id`, False when
 * unset).
 */
export function prepareBaseLineGroupingKeyVehicle<T extends object>(
  results: T,
  baseLineVehicleId: bigint | null,
): T & { readonly vehicleId: bigint | null } {
  return { ...results, vehicleId: isTruthyId(baseLineVehicleId) ? baseLineVehicleId : null };
}

/**
 * `_prepare_base_line_tax_repartition_grouping_key` (:25-29): the vehicle of
 * the base line key, dropped to False when the tax repartition line is used in
 * the tax closing (`tax_rep.use_in_tax_closing`).
 */
export function prepareTaxRepartitionGroupingKeyVehicle<T extends object>(
  results: T,
  baseLineGroupingKeyVehicleId: bigint | null,
  useInTaxClosing: boolean,
): T & { readonly vehicleId: bigint | null } {
  return {
    ...results,
    vehicleId: useInTaxClosing
      ? null
      : isTruthyId(baseLineGroupingKeyVehicleId)
        ? baseLineGroupingKeyVehicleId
        : null,
  };
}

/**
 * `_prepare_tax_line_repartition_grouping_key` (:31-35): the tax line's own
 * vehicle id (`tax_line['vehicle_id'].id`, False when unset).
 */
export function prepareTaxLineRepartitionGroupingKeyVehicle<T extends object>(
  results: T,
  taxLineVehicleId: bigint | null,
): T & { readonly vehicleId: bigint | null } {
  return { ...results, vehicleId: isTruthyId(taxLineVehicleId) ? taxLineVehicleId : null };
}
