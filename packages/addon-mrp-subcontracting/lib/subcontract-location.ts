// Pure port of Odoo 20 mrp_subcontracting stock.location behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_location.py (pinned
// 67611077d3ee). The ORM search, the putaway call and the ValidationError
// raising stay with the caller.

export type SubcontractingLocationError = 'company-location' | 'not-internal';

export interface SubcontractingLocationCheckInput {
  /** The location is its company's subcontracting location. */
  readonly isCompanySubcontractingLocation: boolean;
  /** location.is_subcontract(). */
  readonly isSubcontract: boolean;
  /** stock.location.usage. */
  readonly usage: string;
}

/**
 * _check_subcontracting_location (stock_location.py:17-22): the company's
 * subcontracting location cannot be altered, and a subcontracting location
 * must be internal. Returns the first error code, or null.
 */
export function checkSubcontractingLocation(
  input: SubcontractingLocationCheckInput,
): SubcontractingLocationError | null {
  if (input.isCompanySubcontractingLocation) return 'company-location';
  if (input.isSubcontract && input.usage !== 'internal') return 'not-internal';
  return null;
}

/**
 * is_subcontract (stock_location.py:31-33): the location is the company's
 * subcontracting location or one of its descendants (Odoo _child_of).
 * locationParentById resolves stock.location.location_id.
 */
export function isSubcontractLocation(
  subcontractingLocationId: bigint | null,
  locationId: bigint,
  locationParentById: ReadonlyMap<bigint, bigint | null>,
): boolean {
  if (subcontractingLocationId === null) return false;
  const seen = new Set<bigint>();
  let current: bigint | null = locationId;
  while (current !== null && !seen.has(current)) {
    if (current === subcontractingLocationId) return true;
    seen.add(current);
    current = locationParentById.get(current) ?? null;
  }
  return false;
}

/**
 * _check_access_putaway (stock_location.py:24-29): a subcontractor partner
 * runs the putaway check in sudo mode. Returns whether to use sudo.
 */
export function shouldCheckPutawayWithSudo(isSubcontractorPartner: boolean): boolean {
  return isSubcontractorPartner;
}
