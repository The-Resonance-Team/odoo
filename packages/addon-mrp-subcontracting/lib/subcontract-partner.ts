// Pure port of Odoo 20 mrp_subcontracting partner and supplier behavior.
// Sources: odoo-old/addons/mrp_subcontracting/models/res_partner.py and
// product.py (pinned 67611077d3ee). Relations are plain ids and the caller
// performs the ORM searches and writes.

import type { OdooDomain } from './domain';

/** A BoM as read by the subcontractor computes: its variant and subcontractors. */
export interface SubcontractorBomRef {
  /** mrp.bom.product_id, null for a template BoM. */
  readonly productId: bigint | null;
  /** mrp.bom.subcontractor_ids. */
  readonly subcontractorIds: readonly bigint[];
}

export interface SupplierSubcontractorInput {
  /** product.supplierinfo.partner_id. */
  readonly partnerId: bigint;
  /** product.supplierinfo.product_id, null when the seller targets the template. */
  readonly productId: bigint | null;
  /** supplier.product_tmpl_id.product_variant_ids. */
  readonly productVariantIds: readonly bigint[];
  /** supplier.product_id.variant_bom_ids: BoMs whose product_id is the variant. */
  readonly variantBoms: readonly SubcontractorBomRef[];
  /** supplier.product_tmpl_id.bom_ids. */
  readonly templateBoms: readonly SubcontractorBomRef[];
}

/**
 * _compute_is_subcontractor (product.py:11-16): the seller is a subcontractor
 * when its partner is a subcontractor of one of the product's BoMs. The BoMs
 * are the variant's own BoMs plus the template BoMs that apply to the variant
 * (template-wide, or targeting the seller's product or one of its variants).
 */
export function isSubcontractorSupplier(input: SupplierSubcontractorInput): boolean {
  const products = input.productId !== null ? [input.productId] : input.productVariantIds;
  const boms = [...input.variantBoms];
  for (const bom of input.templateBoms) {
    if (bom.productId === null || products.includes(bom.productId)) boms.push(bom);
  }
  return boms.some((bom) => bom.subcontractorIds.includes(input.partnerId));
}

/**
 * _prepare_sellers (product.py:23-26): when subcontractor ids are given, only
 * sellers of those subcontractors are kept. An empty list does not filter,
 * because Odoo tests params.get('subcontractor_ids') for truthiness.
 */
export function filterSellersForSubcontractors<T extends { readonly partnerId: bigint }>(
  sellers: readonly T[],
  subcontractorIds: readonly bigint[],
): T[] {
  if (subcontractorIds.length === 0) return [...sellers];
  return sellers.filter((seller) => subcontractorIds.includes(seller.partnerId));
}

/** One mrp.bom/_read_group result: the subcontractor and its grouped ids. */
export interface SubcontractorGroup {
  readonly subcontractorId: bigint;
  readonly ids: readonly bigint[];
}

/**
 * The body of _compute_bom_ids, _compute_production_ids and _compute_picking_ids
 * (res_partner.py:21-52): a partner gets the grouped ids of a subcontractor that
 * is itself or one of its children.
 */
export function collectPartnerLinkedIds(
  groups: readonly SubcontractorGroup[],
  partnerId: bigint,
  partnerChildIds: readonly bigint[],
): bigint[] {
  const ids: bigint[] = [];
  for (const group of groups) {
    if (group.subcontractorId === partnerId || partnerChildIds.includes(group.subcontractorId)) {
      ids.push(...group.ids);
    }
  }
  return ids;
}

/**
 * _search_is_subcontractor (res_partner.py:54-59): only 'in' is supported; the
 * domain is the id list of the subcontractors of subcontracting BoMs. Returns
 * null for Odoo's NotImplemented.
 */
export function searchIsSubcontractorDomain(
  operator: string,
  subcontractorIds: readonly bigint[],
): OdooDomain | null {
  if (operator !== 'in') return null;
  return [['id', 'in', subcontractorIds]];
}

export interface PartnerIsSubcontractorInput {
  /** Any user of the partner is a portal user. */
  readonly hasPortalUser: boolean;
  /** Count of subcontracting BoMs naming the partner or its commercial partner. */
  readonly subcontractBomCount: number;
}

/**
 * _compute_is_subcontractor (res_partner.py:61-69): a partner is a
 * subcontractor when it has a portal user and at least one subcontracting BoM
 * names it or its commercial partner.
 */
export function isSubcontractor(input: PartnerIsSubcontractorInput): boolean {
  return input.hasPortalUser && input.subcontractBomCount > 0;
}
