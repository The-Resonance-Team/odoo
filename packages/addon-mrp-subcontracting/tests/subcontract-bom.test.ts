import { describe, expect, test } from 'bun:test';

import {
  checkSubcontractingNoOperation,
  findSubcontractBom,
  matchesSubcontractBom,
  subcontractBomTypeOnDelete,
} from '../index';
import type { SubcontractBomCandidate, SubcontractBomFindCriteria } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/mrp_bom.py.

const bom = (overrides: Partial<SubcontractBomCandidate> = {}): SubcontractBomCandidate => ({
  id: 1n,
  sequence: 10,
  productId: null,
  productTmplId: 100n,
  active: true,
  companyId: null,
  pickingTypeId: null,
  type: 'subcontract',
  subcontractorIds: [7n],
  ...overrides,
});

const criteria = (
  overrides: Partial<SubcontractBomFindCriteria> = {},
): SubcontractBomFindCriteria => ({
  productId: 10n,
  productTmplId: 100n,
  subcontractorAncestorIds: [7n],
  ...overrides,
});

describe('subcontract BoM selection', () => {
  // mrp_bom.py:10-12: the ondelete lambda archives the BoM as a normal one.
  test('deleting the subcontract type writes normal and inactive', () => {
    expect(subcontractBomTypeOnDelete()).toEqual({ type: 'normal', active: false });
  });

  // _check_subcontracting_no_operation, mrp_bom.py:35-38.
  test('a subcontracting BoM cannot have operations or by-products', () => {
    expect(
      checkSubcontractingNoOperation({
        type: 'subcontract',
        hasOperations: true,
        hasByproducts: false,
      }),
    ).toBe('operations-or-byproducts');
    expect(
      checkSubcontractingNoOperation({
        type: 'subcontract',
        hasOperations: false,
        hasByproducts: true,
      }),
    ).toBe('operations-or-byproducts');
    expect(
      checkSubcontractingNoOperation({
        type: 'subcontract',
        hasOperations: false,
        hasByproducts: false,
      }),
    ).toBeNull();
    expect(
      checkSubcontractingNoOperation({ type: 'normal', hasOperations: true, hasByproducts: true }),
    ).toBeNull();
  });
});

describe('findSubcontractBom', () => {
  // _bom_subcontract_find, mrp_bom.py:21-28; the domain is _bom_find_domain,
  // mrp/models/mrp_bom.py:402-414.
  test('no subcontractor means no BoM', () => {
    expect(findSubcontractBom([bom()], criteria({ subcontractorAncestorIds: null }))).toBeNull();
    expect(matchesSubcontractBom(bom(), criteria({ subcontractorAncestorIds: null }))).toBe(false);
  });

  test('the BoM variant or the template BoM matches the product', () => {
    expect(matchesSubcontractBom(bom({ productId: 10n }), criteria())).toBe(true);
    expect(matchesSubcontractBom(bom({ productId: null, productTmplId: 100n }), criteria())).toBe(
      true,
    );
    expect(matchesSubcontractBom(bom({ productId: 11n }), criteria())).toBe(false);
    expect(matchesSubcontractBom(bom({ productId: null, productTmplId: 101n }), criteria())).toBe(
      false,
    );
  });

  test('an inactive BoM never matches', () => {
    expect(matchesSubcontractBom(bom({ active: false }), criteria())).toBe(false);
  });

  test('the company filter accepts no company or the searched company', () => {
    expect(matchesSubcontractBom(bom({ companyId: null }), criteria({ companyId: 3n }))).toBe(true);
    expect(matchesSubcontractBom(bom({ companyId: 3n }), criteria({ companyId: 3n }))).toBe(true);
    expect(matchesSubcontractBom(bom({ companyId: 4n }), criteria({ companyId: 3n }))).toBe(false);
    // Without a company id or context company the filter is not applied.
    expect(matchesSubcontractBom(bom({ companyId: 4n }), criteria())).toBe(true);
    // The context company is the fallback.
    expect(matchesSubcontractBom(bom({ companyId: 4n }), criteria({ contextCompanyId: 3n }))).toBe(
      false,
    );
  });

  test('the picking type filter accepts no picking type or the searched one', () => {
    expect(
      matchesSubcontractBom(bom({ pickingTypeId: null }), criteria({ pickingTypeId: 5n })),
    ).toBe(true);
    expect(matchesSubcontractBom(bom({ pickingTypeId: 5n }), criteria({ pickingTypeId: 5n }))).toBe(
      true,
    );
    expect(matchesSubcontractBom(bom({ pickingTypeId: 6n }), criteria({ pickingTypeId: 5n }))).toBe(
      false,
    );
  });

  test('the BoM type defaults to subcontract', () => {
    expect(matchesSubcontractBom(bom({ type: 'normal' }), criteria())).toBe(false);
    expect(matchesSubcontractBom(bom({ type: 'normal' }), criteria({ bomType: 'normal' }))).toBe(
      true,
    );
  });

  test('a subcontractor ancestor of the BoM subcontractor matches (parent_of)', () => {
    // parent_of: the BoM's subcontractor is the partner or one of its ancestors.
    expect(
      matchesSubcontractBom(
        bom({ subcontractorIds: [50n] }),
        criteria({ subcontractorAncestorIds: [7n, 50n] }),
      ),
    ).toBe(true);
    expect(
      matchesSubcontractBom(
        bom({ subcontractorIds: [8n] }),
        criteria({ subcontractorAncestorIds: [7n, 50n] }),
      ),
    ).toBe(false);
  });

  test('the first BoM wins in sequence, product and id order', () => {
    const boms = [
      bom({ id: 3n, sequence: 20 }),
      bom({ id: 2n, sequence: 10, productId: null }),
      bom({ id: 1n, sequence: 10, productId: 10n }),
    ];
    expect(findSubcontractBom(boms, criteria())?.id).toBe(1n);
    // product_id sorts null last at equal sequence, like PostgreSQL ASC.
    expect(findSubcontractBom([boms[0], boms[1]], criteria())?.id).toBe(2n);
    // The id breaks the last tie.
    expect(findSubcontractBom([bom({ id: 4n }), bom({ id: 5n })], criteria())?.id).toBe(4n);
  });
});
