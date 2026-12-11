// Pure ports of fleet.vehicle.model.brand behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_model_brand.py
// (pinned 67611077d3ee).

export interface BrandModelRow {
  readonly brandId: bigint;
  readonly active: boolean;
}

/**
 * `_compute_model_count` (fleet_vehicle_model_brand.py:18-26): active models
 * per brand from the read group, zero when none.
 */
export function computeModelCount(brandId: bigint, models: ReadonlyArray<BrandModelRow>): number {
  let count = 0;
  for (const model of models) {
    if (model.brandId === brandId && model.active) {
      count += 1;
    }
  }
  return count;
}
