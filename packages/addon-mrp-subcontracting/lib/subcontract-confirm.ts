// Pure port of the mrp_subcontracting `_action_confirm` decisions.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_move.py:63-119
// (pinned 67611077d3ee). The picking assignment, production_group writes and
// the super() call stay with the caller.

export interface SubcontractConfirmInput {
  readonly locationSrcUsage: string;
  readonly locationDestUsage: string;
  /** move.move_orig_ids.production_id is set. */
  readonly hasOrigProduction: boolean;
  /** move._get_subcontract_bom() found a BoM. */
  readonly hasBom: boolean;
}

/**
 * The guards of _action_confirm (stock_move.py:88-101): only a move from a
 * supplier (not back to one), without a linked production, with a
 * subcontracting BoM, becomes a subcontract receipt.
 */
export function shouldConvertToSubcontract(input: SubcontractConfirmInput): boolean {
  if (input.locationSrcUsage !== 'supplier' || input.locationDestUsage === 'supplier') {
    return false;
  }
  if (input.hasOrigProduction) return false;
  return input.hasBom;
}

/**
 * The subcontracting location of _action_confirm (stock_move.py:102-104): the
 * partner's location, else the company's.
 */
export function pickSubcontractingLocation(
  partnerSubcontractorLocationId: bigint | null,
  companySubcontractingLocationId: bigint | null,
): bigint | null {
  return partnerSubcontractorLocationId ?? companySubcontractingLocationId;
}

export interface SubcontractConfirmValues {
  readonly productionGroupId: null;
  readonly isSubcontract: true;
  readonly locationId: bigint;
}

/** The move values written by _action_confirm (stock_move.py:107-111). */
export function subcontractConfirmValues(locationId: bigint): SubcontractConfirmValues {
  return { productionGroupId: null, isSubcontract: true, locationId };
}
