import { describe, expect, test } from 'bun:test';

import {
  checkDiscountAmount,
  expandCategoryIds,
  PH_DISCOUNT_PRIVILEGE_TEMPLATES,
  privilegeLabel,
} from '@odoo/addon-l10n-ph-invoice';

// Ported from odoo-old/addons/l10n_ph_invoice/models/l10n_ph_discount_privilege.py,
// models/template_ph.py and models/account_move.py.
describe('discount amount constraint (l10n_ph_discount_privilege.py:63-71)', () => {
  const message = 'Discount Amount must be greater than 0 and at most 100%.';

  test('rejects zero, negative and more than 100%', () => {
    // test_privilege_model_constraint_positive_amount (test file:164-168).
    for (const amount of [0.0, -0.05, 1.1]) {
      expect(checkDiscountAmount(amount)).toBe(message);
    }
  });

  test('accepts the 100% boundary and ordinary fractions', () => {
    expect(checkDiscountAmount(1.0)).toBeNull();
    expect(checkDiscountAmount(0.2)).toBeNull();
  });
});

describe('_l10n_ph_get_applied_category_ids (l10n_ph_discount_privilege.py:73-83)', () => {
  const parents = new Map<number, number | null>([
    [1, null],
    [2, 1],
    [3, 2],
    [4, null],
  ]);
  const sorted = (ids: Set<number>) => [...ids].sort((a, b) => a - b);

  test('a parent category covers all its descendants', () => {
    // test_apply_product_category_scope_matches_child_categories (test file:288-350).
    expect(sorted(expandCategoryIds([1], parents))).toEqual([1, 2, 3]);
    expect(sorted(expandCategoryIds([2], parents))).toEqual([2, 3]);
    expect(sorted(expandCategoryIds([4], parents))).toEqual([4]);
  });

  test('an empty selection stays empty', () => {
    expect(expandCategoryIds([], parents).size).toBe(0);
  });
});

describe('privilege label (account_move.py:73-78)', () => {
  test('SC and PWD use short labels, other types their name', () => {
    expect(privilegeLabel({ discountType: 'sc', name: '20% Senior Citizen Discount' })).toBe('SC');
    expect(privilegeLabel({ discountType: 'pwd', name: '20% PWD Discount' })).toBe('PWD');
    expect(privilegeLabel({ discountType: 'special', name: '5% Senior Citizen Discount' })).toBe(
      '5% Senior Citizen Discount',
    );
  });
});

describe('chart template privileges (template_ph.py:11-33)', () => {
  test('the three PH privileges and their references', () => {
    expect(Object.keys(PH_DISCOUNT_PRIVILEGE_TEMPLATES)).toEqual([
      'l10n_ph_discount_privilege_sc_20_vat_incl',
      'l10n_ph_discount_privilege_pwd_20_vat_incl',
      'l10n_ph_discount_privilege_sc_5',
    ]);
    expect(PH_DISCOUNT_PRIVILEGE_TEMPLATES.l10n_ph_discount_privilege_sc_20_vat_incl).toEqual({
      name: '20% Senior Citizen Discount',
      discountType: 'sc',
      discountAmount: 0.2,
      fiscalPositionRef: 'l10n_ph_fiscal_position_discount_privileges',
      accountRef: 'l10n_ph_account_401021',
    });
    expect(PH_DISCOUNT_PRIVILEGE_TEMPLATES.l10n_ph_discount_privilege_pwd_20_vat_incl).toEqual({
      name: '20% PWD Discount',
      discountType: 'pwd',
      discountAmount: 0.2,
      fiscalPositionRef: 'l10n_ph_fiscal_position_discount_privileges',
      accountRef: 'l10n_ph_account_401022',
    });
    expect(PH_DISCOUNT_PRIVILEGE_TEMPLATES.l10n_ph_discount_privilege_sc_5).toEqual({
      name: '5% Senior Citizen Discount',
      discountType: 'special',
      discountAmount: 0.05,
      fiscalPositionRef: null,
      accountRef: 'l10n_ph_account_401021',
    });
  });
});
