// Pure port of the stock_fleet extension of fleet.vehicle.model.category.
// Source: odoo-old/addons/stock_fleet/models/fleet_vehicle_model.py (pinned
// 67611077d3ee), lines cited per function.
// The capacity UoM labels come from product.template's ir.config_parameter
// helpers in addon-product; they are inputs here.

export interface VehicleModelCategoryDisplayInput {
  /** The category's own display name after the super compute. */
  readonly displayName: string;
  readonly weightCapacity: number;
  readonly weightUomName: string;
  readonly volumeCapacity: number;
  readonly volumeUomName: string;
  /**
   * `format_list(env, items, 'unit-short')`: the locale-dependent list join.
   * Defaults to the English comma join.
   */
  readonly formatList?: (items: readonly string[]) => string;
}

/**
 * `_compute_display_name` (:15-25): a category with a weight or volume
 * capacity shows them after its name, in parentheses, joined by `format_list`.
 */
/** Python str(float) of a capacity: a whole number keeps its .0. */
function formatCapacity(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export function computeVehicleModelCategoryDisplayName(
  input: VehicleModelCategoryDisplayInput,
): string {
  const additionalInfo: string[] = [];
  if (input.weightCapacity) {
    additionalInfo.push(`${formatCapacity(input.weightCapacity)} ${input.weightUomName}`);
  }
  if (input.volumeCapacity) {
    additionalInfo.push(`${formatCapacity(input.volumeCapacity)} ${input.volumeUomName}`);
  }
  if (additionalInfo.length === 0) return input.displayName;
  const formatList = input.formatList ?? ((items: readonly string[]) => items.join(', '));
  return `${input.displayName} (${formatList(additionalInfo)})`;
}
