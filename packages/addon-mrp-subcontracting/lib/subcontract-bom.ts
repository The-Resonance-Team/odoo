// Pure port of Odoo 20 mrp_subcontracting BoM behavior.
// Source: odoo-old/addons/mrp_subcontracting/models/mrp_bom.py (pinned
// 67611077d3ee). The ORM search and ValidationError raising stay with the
// caller; these helpers only apply Odoo's rules to plain values.

/** The selection value added to mrp.bom.type. */
export const SUBCONTRACT_BOM_TYPE = 'subcontract';

export interface SubcontractBomDeleteValues {
  readonly type: 'normal';
  readonly active: false;
}

/**
 * The `ondelete` lambda of the `type` selection (mrp_bom.py:10-12): removing
 * the subcontracting type writes the BoM back to a normal, archived one.
 */
export function subcontractBomTypeOnDelete(): SubcontractBomDeleteValues {
  return { type: 'normal', active: false };
}

export interface SubcontractingBomCheckInput {
  readonly type: string;
  readonly hasOperations: boolean;
  readonly hasByproducts: boolean;
}

/**
 * _check_subcontracting_no_operation (mrp_bom.py:35-38): a subcontracting BoM
 * cannot have operation or by-product lines. Returns the error code, or null.
 */
export function checkSubcontractingNoOperation(
  input: SubcontractingBomCheckInput,
): 'operations-or-byproducts' | null {
  if (input.type === SUBCONTRACT_BOM_TYPE && (input.hasOperations || input.hasByproducts)) {
    return 'operations-or-byproducts';
  }
  return null;
}

/** One mrp.bom row considered by _bom_subcontract_find. */
export interface SubcontractBomCandidate {
  readonly id: bigint;
  readonly sequence: number;
  readonly productId: bigint | null;
  readonly productTmplId: bigint;
  readonly active: boolean;
  readonly companyId: bigint | null;
  readonly pickingTypeId: bigint | null;
  readonly type: string;
  readonly subcontractorIds: readonly bigint[];
}

export interface SubcontractBomFindCriteria {
  readonly productId: bigint;
  readonly productTmplId: bigint;
  readonly pickingTypeId?: bigint | null;
  readonly companyId?: bigint | null;
  /** The mrp.bom search context company, used when companyId is falsy. */
  readonly contextCompanyId?: bigint | null;
  /** Defaults to 'subcontract', the method signature's bom_type. */
  readonly bomType?: string;
  /**
   * The subcontractor and all its ancestors (res.partner parent_of), or null
   * when no subcontractor is given: Odoo then returns an empty recordset.
   */
  readonly subcontractorAncestorIds?: readonly bigint[] | null;
}

/**
 * The domain of _bom_subcontract_find (mrp_bom.py:21-28) applied to one
 * candidate: the product is the BoM variant or its template BoM, the BoM is
 * active, matches the company/picking-type/type filters when given, and one of
 * its subcontractors is the subcontractor or one of its ancestors
 * (parent_of). Without a subcontractor Odoo returns no BoM at all.
 */
export function matchesSubcontractBom(
  bom: SubcontractBomCandidate,
  criteria: SubcontractBomFindCriteria,
): boolean {
  const subcontractorAncestorIds = criteria.subcontractorAncestorIds;
  if (!subcontractorAncestorIds) return false;
  const productMatches =
    bom.productId === criteria.productId ||
    (bom.productId === null && bom.productTmplId === criteria.productTmplId);
  if (!productMatches || !bom.active) return false;
  const companyId = criteria.companyId ?? criteria.contextCompanyId ?? null;
  if (companyId !== null && bom.companyId !== null && bom.companyId !== companyId) return false;
  const pickingTypeId = criteria.pickingTypeId ?? null;
  if (pickingTypeId !== null && bom.pickingTypeId !== null && bom.pickingTypeId !== pickingTypeId) {
    return false;
  }
  if (bom.type !== (criteria.bomType ?? SUBCONTRACT_BOM_TYPE)) return false;
  return bom.subcontractorIds.some((id) => subcontractorAncestorIds.includes(id));
}

/**
 * _bom_subcontract_find (mrp_bom.py:21-28): the first matching BoM in Odoo's
 * search order (sequence, product_id, id), or null. product_id sorts null
 * last, as PostgreSQL does for an ascending order.
 */
export function findSubcontractBom(
  boms: readonly SubcontractBomCandidate[],
  criteria: SubcontractBomFindCriteria,
): SubcontractBomCandidate | null {
  const matches = boms.filter((bom) => matchesSubcontractBom(bom, criteria));
  matches.sort((left, right) => {
    if (left.sequence !== right.sequence) return left.sequence - right.sequence;
    if (left.productId !== right.productId) {
      if (left.productId === null) return 1;
      if (right.productId === null) return -1;
      return left.productId < right.productId ? -1 : 1;
    }
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  return matches[0] ?? null;
}
