// Pure ports of fleet.vehicle.model behavior.
// Source: odoo-old/addons/fleet/models/fleet_vehicle_model.py
// (pinned 67611077d3ee). Searches and read groups stay in the caller.

export interface ModelDisplayNameValues {
  readonly name: string;
  readonly brandName?: string | null;
}

/**
 * `_compute_display_name` (fleet_vehicle_model.py:79-85): `brand/name` when
 * the brand has a name, otherwise the model name.
 */
export function computeModelDisplayName(values: ModelDisplayNameValues): string {
  const brandName = values.brandName ?? '';
  return brandName ? `${brandName}/${values.name}` : values.name;
}

/**
 * The `Domain.NEGATIVE_OPERATORS` set (odoo/orm/domains.py:126-135) that makes
 * `_search_display_name` return NotImplemented.
 */
const NEGATIVE_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

export type ModelDisplayNameDomain = ReadonlyArray<'|' | readonly [string, string, unknown]>;

/**
 * `_search_display_name` (fleet_vehicle_model.py:73-77): match the name or
 * the brand name; negative operators are not supported (null).
 */
export function searchModelDisplayNameDomain(
  operator: string,
  value: unknown,
): ModelDisplayNameDomain | null {
  if (NEGATIVE_OPERATORS.has(operator)) {
    return null;
  }
  return ['|', ['name', operator, value], ['brand_id.name', operator, value]];
}

/**
 * `_compute_vehicle_count` (fleet_vehicle_model.py:87-93): the read-group
 * count per model id, zero when the model has no vehicle.
 */
export function computeVehicleCount(
  modelId: bigint,
  countByModel: ReadonlyMap<bigint, number>,
): number {
  return countByModel.get(modelId) ?? 0;
}
