// Pure ports of the stock_delivery stock.package extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_package.py (pinned
// 67611077d3ee), lines cited per function.
// The package weight recursion (`_get_weight`), the UoM labels from
// ir.config_parameter and the ORM writes stay with the caller.

/** `_compute_weight_is_kg` (:22-28) first half: the weight UoM is the kg one. */
export function computeWeightIsKg(weightUomId: bigint | null, kgUomId: bigint | null): boolean {
  return weightUomId != null && weightUomId === kgUomId;
}

/** `_compute_weight_is_kg` (:22-28) second half: the rounding is 10^-digits. */
export function computeWeightUomRounding(digits: number): number {
  return 10 ** -digits;
}

/**
 * `_pre_put_in_pack_hook` (:36-46) line selection: only move lines with a
 * carrier are considered, and they are narrowed to the picking in context
 * when one is set. The carrier type of the selected lines is then resolved by
 * `resolvePackageCarrierType` and written to the context by the caller.
 */
export function selectPackageMoveLineIndices(input: {
  readonly lineCarrierIds: readonly (bigint | null)[];
  readonly linePickingIds: readonly bigint[];
  readonly contextPickingId: bigint | null;
}): number[] {
  const indices: number[] = [];
  input.lineCarrierIds.forEach((carrierId, index) => {
    if (carrierId == null) return;
    if (input.contextPickingId != null && input.linePickingIds[index] !== input.contextPickingId) {
      return;
    }
    indices.push(index);
  });
  return indices;
}

/**
 * `_post_put_in_pack_hook` (:48-53): a truthy context weight is written on the
 * new package as its shipping weight.
 */
export function computePostPutInPackShippingWeight(contextWeight: number | null): number | null {
  return contextWeight ? contextWeight : null;
}
