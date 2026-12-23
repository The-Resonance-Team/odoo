// Odoo 20 source: odoo-old/addons/sale_edi_ubl/models/customer_product_reference.py
// (_find_matching_ref :64-76, find_product_matching_reference :53-61,
// create_or_update_product_reference :29-50, _product_partner_unique :23-26).
import { describe, expect, test } from 'bun:test';

import {
  findMatchingCustomerProductReference,
  findProductMatchingReference,
  isCustomerProductReferenceUnique,
  planCustomerProductReference,
} from '../index';

import type { CustomerProductReference } from '../index';

const references: readonly CustomerProductReference[] = [
  { id: 1, partnerId: 10, productId: 100, customerProductReference: 'REF-A' },
  { id: 2, partnerId: 10, productId: 101, customerProductReference: 'REF-B' },
  { id: 3, partnerId: 20, productId: 100, customerProductReference: 'REF-A' },
];

describe('findMatchingCustomerProductReference (_find_matching_ref)', () => {
  test('matches both the partner and the reference text', () => {
    expect(findMatchingCustomerProductReference(references, 10, 'REF-A')).toEqual(references[0]);
    expect(findMatchingCustomerProductReference(references, 20, 'REF-A')).toEqual(references[2]);
  });

  test('returns undefined when the partner has no such reference', () => {
    expect(findMatchingCustomerProductReference(references, 10, 'REF-C')).toBeUndefined();
    expect(findMatchingCustomerProductReference(references, 30, 'REF-A')).toBeUndefined();
  });
});

describe('findProductMatchingReference (find_product_matching_reference)', () => {
  test('returns the product of the matching reference', () => {
    expect(findProductMatchingReference(references, 10, 'REF-B')).toBe(101);
    expect(findProductMatchingReference(references, 20, 'REF-A')).toBe(100);
  });

  test('returns null when nothing matches', () => {
    expect(findProductMatchingReference(references, 10, 'REF-Z')).toBeNull();
  });
});

describe('isCustomerProductReferenceUnique (_product_partner_unique)', () => {
  test('rejects a second reference for the same product and partner', () => {
    expect(isCustomerProductReferenceUnique(references, { partnerId: 10, productId: 100 })).toBe(
      false,
    );
  });

  test('ignores the candidate row itself', () => {
    expect(
      isCustomerProductReferenceUnique(references, { id: 1, partnerId: 10, productId: 100 }),
    ).toBe(true);
  });

  test('accepts a new pair', () => {
    expect(
      isCustomerProductReferenceUnique(references, {
        partnerId: 20,
        productId: 101,
      }),
    ).toBe(true);
  });
});

describe('planCustomerProductReference (create_or_update_product_reference)', () => {
  test('creates a reference the partner does not have yet', () => {
    expect(planCustomerProductReference(references, 10, 102, 'REF-C')).toEqual({
      action: 'create',
      values: {
        partnerId: 10,
        productId: 102,
        customerProductReference: 'REF-C',
      },
    });
  });

  test('updates the product of an existing reference', () => {
    expect(planCustomerProductReference(references, 10, 999, 'REF-A')).toEqual({
      action: 'update',
      referenceId: 1,
      productId: 999,
    });
  });

  test('does nothing when the reference already points to the product', () => {
    expect(planCustomerProductReference(references, 10, 100, 'REF-A')).toEqual({
      action: 'none',
    });
  });
});
