import { describe, expect, test } from 'bun:test';

import {
  collectPartnerLinkedIds,
  filterSellersForSubcontractors,
  isSubcontractor,
  isSubcontractorSupplier,
  searchIsSubcontractorDomain,
} from '../index';
import type { SupplierSubcontractorInput } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/res_partner.py and product.py.

const supplier = (
  overrides: Partial<SupplierSubcontractorInput> = {},
): SupplierSubcontractorInput => ({
  partnerId: 7n,
  productId: 10n,
  productVariantIds: [10n, 11n],
  variantBoms: [],
  templateBoms: [],
  ...overrides,
});

describe('supplier is_subcontractor', () => {
  // _compute_is_subcontractor, product.py:11-16.
  test('a subcontractor of a variant BoM is a subcontractor', () => {
    expect(
      isSubcontractorSupplier(
        supplier({ variantBoms: [{ productId: 10n, subcontractorIds: [7n] }] }),
      ),
    ).toBe(true);
    expect(
      isSubcontractorSupplier(
        supplier({ variantBoms: [{ productId: 10n, subcontractorIds: [8n] }] }),
      ),
    ).toBe(false);
  });

  test('a template BoM applies when it is template-wide or targets the seller product', () => {
    const templateWide = { productId: null, subcontractorIds: [7n] };
    const productSpecific = { productId: 10n, subcontractorIds: [7n] };
    const otherVariant = { productId: 99n, subcontractorIds: [7n] };
    expect(isSubcontractorSupplier(supplier({ templateBoms: [templateWide] }))).toBe(true);
    expect(isSubcontractorSupplier(supplier({ templateBoms: [productSpecific] }))).toBe(true);
    expect(isSubcontractorSupplier(supplier({ templateBoms: [otherVariant] }))).toBe(false);
  });

  test('without a seller product the template variants are the product set', () => {
    expect(
      isSubcontractorSupplier(
        supplier({ productId: null, templateBoms: [{ productId: 11n, subcontractorIds: [7n] }] }),
      ),
    ).toBe(true);
    expect(
      isSubcontractorSupplier(
        supplier({ productId: null, templateBoms: [{ productId: 99n, subcontractorIds: [7n] }] }),
      ),
    ).toBe(false);
  });
});

describe('sellers', () => {
  // _prepare_sellers, product.py:23-26.
  test('sellers are filtered on the given subcontractor ids', () => {
    const sellers = [{ partnerId: 7n }, { partnerId: 8n }];
    expect(filterSellersForSubcontractors(sellers, [8n])).toEqual([{ partnerId: 8n }]);
    // An empty id list does not filter (Python truthiness).
    expect(filterSellersForSubcontractors(sellers, [])).toEqual(sellers);
  });
});

describe('partner computes', () => {
  // _compute_bom_ids / _compute_production_ids / _compute_picking_ids,
  // res_partner.py:21-52.
  test('a partner collects the ids of itself and its children', () => {
    const groups = [
      { subcontractorId: 7n, ids: [1n, 2n] },
      { subcontractorId: 8n, ids: [3n] },
      { subcontractorId: 9n, ids: [4n] },
    ];
    expect(collectPartnerLinkedIds(groups, 7n, [8n])).toEqual([1n, 2n, 3n]);
    expect(collectPartnerLinkedIds(groups, 7n, [])).toEqual([1n, 2n]);
    expect(collectPartnerLinkedIds(groups, 9n, [])).toEqual([4n]);
  });

  // _search_is_subcontractor, res_partner.py:54-59.
  test('only the in operator is implemented', () => {
    expect(searchIsSubcontractorDomain('in', [7n])).toEqual([['id', 'in', [7n]]]);
    expect(searchIsSubcontractorDomain('=', [7n])).toBeNull();
    expect(searchIsSubcontractorDomain('not in', [7n])).toBeNull();
  });

  // _compute_is_subcontractor, res_partner.py:61-69.
  test('being a subcontractor needs a portal user and a subcontracting BoM', () => {
    expect(isSubcontractor({ hasPortalUser: true, subcontractBomCount: 1 })).toBe(true);
    expect(isSubcontractor({ hasPortalUser: false, subcontractBomCount: 1 })).toBe(false);
    expect(isSubcontractor({ hasPortalUser: true, subcontractBomCount: 0 })).toBe(false);
  });
});
