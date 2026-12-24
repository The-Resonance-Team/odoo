// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.location extensions.
// Sources: odoo-old/addons/mrp_subcontracting/models/stock_location.py

export interface SubcontractLocationNode {
  readonly id: bigint;
  readonly parentId: bigint | null;
}

export function isSubcontractLocation(input: {
  readonly locationId: bigint;
  readonly subcontractingLocationId: bigint | null;
  readonly parentById: ReadonlyMap<bigint, bigint | null>;
}): boolean {
  if (input.subcontractingLocationId === null) return false;
  const seen = new Set<bigint>();
  let current: bigint | null = input.locationId;
  while (current !== null && !seen.has(current)) {
    if (current === input.subcontractingLocationId) return true;
    seen.add(current);
    current = input.parentById.get(current) ?? null;
  }
  return false;
}

export function hasSingleSubcontractor(subcontractorIds: readonly bigint[]): boolean {
  return subcontractorIds.length === 1;
}
