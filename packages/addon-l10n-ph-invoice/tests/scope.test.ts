import { describe, expect, test } from 'bun:test';

import {
  lineMatchesScope,
  onchangePrivilegeScope,
  previewPrivilegeForLine,
  privilegeAppliesToLine,
} from '@odoo/addon-l10n-ph-invoice';
import type { PrivilegeRef } from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py.

const privilege = (id: number, name = `Privilege ${id}`): PrivilegeRef => ({
  id,
  name,
  discountType: 'pwd',
  discountAmount: 0.2,
});

describe('_line_matches_scope (wizard:162-172)', () => {
  const source = { productId: 10, productCategoryId: 20 };

  test('all matches every line', () => {
    expect(
      lineMatchesScope({ applyOn: 'all', scopeCategoryIds: [], scopeProductIds: [], source }),
    ).toBe(true);
  });

  test('category scope matches an expanded child category', () => {
    // test_apply_product_category_scope_matches_child_categories (test file:288-350).
    expect(
      lineMatchesScope({
        applyOn: 'product_category',
        scopeCategoryIds: [5, 20],
        scopeProductIds: [],
        source,
      }),
    ).toBe(true);
    expect(
      lineMatchesScope({
        applyOn: 'product_category',
        scopeCategoryIds: [5],
        scopeProductIds: [],
        source,
      }),
    ).toBe(false);
  });

  test('product scope needs a non-empty selection', () => {
    expect(
      lineMatchesScope({ applyOn: 'product', scopeCategoryIds: [], scopeProductIds: [], source }),
    ).toBe(false);
    expect(
      lineMatchesScope({
        applyOn: 'product',
        scopeCategoryIds: [],
        scopeProductIds: [10],
        source,
      }),
    ).toBe(true);
    expect(
      lineMatchesScope({
        applyOn: 'product',
        scopeCategoryIds: [],
        scopeProductIds: [11],
        source,
      }),
    ).toBe(false);
  });
});

describe('_privilege_applies_to_line (wizard:174-199)', () => {
  const fiscalPosition = { id: 1, taxMap: new Map([[12, [0]]]) };

  test('a category restriction must contain the line category', () => {
    expect(
      privilegeAppliesToLine({
        privilegeCategoryIds: [20],
        fiscalPosition: null,
        sourceCategoryId: 21,
        prePrivilegeTaxIds: [],
      }),
    ).toBe(false);
    expect(
      privilegeAppliesToLine({
        privilegeCategoryIds: [20],
        fiscalPosition: null,
        sourceCategoryId: 20,
        prePrivilegeTaxIds: [],
      }),
    ).toBe(true);
  });

  test('a fiscal-position privilege needs a mapped pre-privilege tax', () => {
    // test_fp_privilege_skips_lines_without_mappable_taxes (test file:404-444).
    expect(
      privilegeAppliesToLine({
        privilegeCategoryIds: [],
        fiscalPosition,
        sourceCategoryId: null,
        prePrivilegeTaxIds: [12],
      }),
    ).toBe(true);
    expect(
      privilegeAppliesToLine({
        privilegeCategoryIds: [],
        fiscalPosition,
        sourceCategoryId: null,
        prePrivilegeTaxIds: [7],
      }),
    ).toBe(false);
    expect(
      privilegeAppliesToLine({
        privilegeCategoryIds: [],
        fiscalPosition: { id: 2, taxMap: new Map() },
        sourceCategoryId: null,
        prePrivilegeTaxIds: [12],
      }),
    ).toBe(false);
  });
});

describe('_get_preview_privilege_for_line (wizard:201-209)', () => {
  const selected = privilege(1, 'Selected');
  const applied = privilege(2, 'Applied');
  const base = {
    applyOn: 'all' as const,
    scopeCategoryIds: [],
    scopeProductIds: [],
    source: { productId: 10, productCategoryId: 20 },
    privilegeCategoryIds: [],
    fiscalPosition: null,
    sourceCategoryId: 20,
    prePrivilegeTaxIds: [],
    appliedPrivilege: applied,
  };

  test('the selected privilege wins when it applies', () => {
    expect(previewPrivilegeForLine({ ...base, selectedPrivilege: selected })).toBe(selected);
  });

  test('otherwise the applied privilege is kept', () => {
    expect(previewPrivilegeForLine({ ...base, selectedPrivilege: null })).toBe(applied);
    const restricted = { ...base, selectedPrivilege: selected, privilegeCategoryIds: [99] };
    expect(previewPrivilegeForLine(restricted)).toBe(applied);
  });
});

describe('_onchange_privilege_id (wizard:305-320)', () => {
  test('a category-scoped privilege selects the overlapping categories', () => {
    // test_onchange_privilege_sets_category_scope (test file:1004-1030).
    expect(
      onchangePrivilegeScope({
        hasPrivilege: true,
        privilegeCategoryIds: [1, 2],
        availableCategoryIds: [2, 3],
      }),
    ).toEqual({ applyOn: 'product_category', categoryIds: [2] });
  });

  test('no overlap, no privilege or no category leaves the scope unchanged', () => {
    expect(
      onchangePrivilegeScope({
        hasPrivilege: true,
        privilegeCategoryIds: [1],
        availableCategoryIds: [2],
      }),
    ).toBeNull();
    expect(
      onchangePrivilegeScope({
        hasPrivilege: false,
        privilegeCategoryIds: [2],
        availableCategoryIds: [2],
      }),
    ).toBeNull();
    expect(
      onchangePrivilegeScope({
        hasPrivilege: true,
        privilegeCategoryIds: [],
        availableCategoryIds: [2],
      }),
    ).toBeNull();
  });
});
