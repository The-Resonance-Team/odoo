// Pure ports of Odoo 20 mrp_subcontracting_dropshipping purchase.order extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/purchase.py

export function computeDefaultLocationDestIdIsSubcontractingLoc(
  locationIsSubcontract: boolean,
): boolean {
  return locationIsSubcontract;
}

export interface ComputeDestAddressIdInput {
  readonly defaultLocationDestIdIsSubcontractingLoc: boolean;
  readonly subcontractorIds: readonly bigint[];
  readonly superDestAddressId: bigint | null;
}

export function computeDestAddressId(input: ComputeDestAddressIdInput): bigint | null {
  if (input.defaultLocationDestIdIsSubcontractingLoc) {
    if (input.subcontractorIds.length === 1) return input.subcontractorIds[0] ?? null;
    return input.superDestAddressId;
  }
  return input.superDestAddressId;
}

export function computePickingTypeWarning(
  isSubcontractingLoc: boolean,
): { title: string; message: string } | null {
  if (!isSubcontractingLoc) return null;
  return {
    title: 'Warning',
    message: 'Please note this purchase order is for subcontracting purposes.',
  };
}

export function getDestinationLocation(input: {
  readonly isSubcontractingLoc: boolean;
  readonly destAddressPropertyStockSubcontractorId: bigint | null;
  readonly superDestinationLocationId: bigint | null;
}): bigint | null {
  if (input.isSubcontractingLoc) return input.destAddressPropertyStockSubcontractorId;
  return input.superDestinationLocationId;
}

export function getFinalLocationRecord(input: {
  readonly isSubcontractingLoc: boolean;
  readonly hasDestAddress: boolean;
  readonly destAddressPropertyStockSubcontractorId: bigint | null;
  readonly superFinalLocationId: bigint | null;
}): bigint | null {
  if (input.isSubcontractingLoc && input.hasDestAddress)
    return input.destAddressPropertyStockSubcontractorId;
  return input.superFinalLocationId;
}
