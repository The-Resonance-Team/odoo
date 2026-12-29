// Pure ports of the customer.product.reference behavior of Odoo 20.
// Source: odoo-old/addons/sale_edi_ubl/models/customer_product_reference.py
//   fields and _product_partner_unique         :10-26
//   create_or_update_product_reference         :29-50
//   find_product_matching_reference            :53-61
//   _find_matching_ref                        :64-76
//
// Odoo searches, creates and writes records; here a reference is a plain
// value and the functions only return the decision.

import type { RecordId } from './types';

export interface CustomerProductReference {
  readonly id: RecordId;
  readonly partnerId: RecordId;
  readonly productId: RecordId;
  readonly customerProductReference: string;
}

/**
 * _find_matching_ref (:64-76): the first reference of the partner whose text
 * matches, like the limit-1 search.
 */
export function findMatchingCustomerProductReference(
  references: readonly CustomerProductReference[],
  partnerId: RecordId,
  productReference: string,
): CustomerProductReference | undefined {
  return references.find(
    (reference) =>
      reference.partnerId === partnerId && reference.customerProductReference === productReference,
  );
}

/**
 * find_product_matching_reference (:53-61): the product of the matching
 * reference, or null when the partner has no such reference.
 */
export function findProductMatchingReference(
  references: readonly CustomerProductReference[],
  partnerId: RecordId,
  productReference: string,
): RecordId | null {
  return (
    findMatchingCustomerProductReference(references, partnerId, productReference)?.productId ?? null
  );
}

export interface CustomerProductReferenceCandidate {
  /** The row being written, when it already exists. */
  readonly id?: RecordId;
  readonly partnerId: RecordId;
  readonly productId: RecordId;
}

/**
 * _product_partner_unique (:23-26): a (product, partner) pair appears at most
 * once. The candidate row itself is ignored when it has an id.
 */
export function isCustomerProductReferenceUnique(
  references: readonly CustomerProductReference[],
  candidate: CustomerProductReferenceCandidate,
): boolean {
  return !references.some(
    (reference) =>
      reference.id !== candidate.id &&
      reference.partnerId === candidate.partnerId &&
      reference.productId === candidate.productId,
  );
}

export interface CustomerProductReferenceValues {
  readonly partnerId: RecordId;
  readonly productId: RecordId;
  readonly customerProductReference: string;
}

export type CustomerProductReferencePlan =
  | { readonly action: 'create'; readonly values: CustomerProductReferenceValues }
  | { readonly action: 'update'; readonly referenceId: RecordId; readonly productId: RecordId }
  | { readonly action: 'none' };

/**
 * create_or_update_product_reference (:29-50): create the reference when the
 * partner has none with that text, otherwise move it to the latest product
 * only when it differs. The ORM create/write is the caller's.
 */
export function planCustomerProductReference(
  references: readonly CustomerProductReference[],
  partnerId: RecordId,
  productId: RecordId,
  productReference: string,
): CustomerProductReferencePlan {
  const matchingReference = findMatchingCustomerProductReference(
    references,
    partnerId,
    productReference,
  );
  if (!matchingReference) {
    return {
      action: 'create',
      values: { partnerId, productId, customerProductReference: productReference },
    };
  }
  if (matchingReference.productId !== productId) {
    return { action: 'update', referenceId: matchingReference.id, productId };
  }
  return { action: 'none' };
}
