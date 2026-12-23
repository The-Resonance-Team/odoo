import { describe, expect, test } from 'bun:test';

import {
  POS_WITHHOLDING_TAX_FIELD,
  isWithholdingTax,
  posTaxDataFields,
} from '@odoo/addon-l10n-account-withholding-tax-pos';

// Ported from odoo-old/addons/l10n_account_withholding_tax_pos/models/account_tax.py:8-13
// (Odoo 20 @ 67611077d3ee).

// point_of_sale/models/account_tax.py:57-63, the super() list at the pin.
const POINT_OF_SALE_TAX_FIELDS = [
  'id',
  'name',
  'price_include',
  'include_base_amount',
  'is_base_affected',
  'has_negative_factor',
  'amount_type',
  'children_tax_ids',
  'amount',
  'company_id',
  'id',
  'sequence',
  'tax_group_id',
  'fiscal_position_ids',
];

describe('account.tax._load_pos_data_fields (models/account_tax.py:8-13)', () => {
  test('appends is_withholding_tax to the point_of_sale fields', () => {
    expect(posTaxDataFields(POINT_OF_SALE_TAX_FIELDS)).toEqual([
      ...POINT_OF_SALE_TAX_FIELDS,
      'is_withholding_tax',
    ]);
  });

  test('keeps the base order and its duplicates', () => {
    expect(posTaxDataFields(['id', 'id'])).toEqual(['id', 'id', 'is_withholding_tax']);
  });

  test('an empty base list still loads the field', () => {
    expect(posTaxDataFields([])).toEqual(['is_withholding_tax']);
  });

  test('the append is unconditional, as in Odoo', () => {
    expect(posTaxDataFields(['is_withholding_tax'])).toEqual([
      'is_withholding_tax',
      'is_withholding_tax',
    ]);
  });

  test('the base list is not mutated', () => {
    const base = ['id'];
    posTaxDataFields(base);
    expect(base).toEqual(['id']);
  });

  test('the field name is the one the loader appends', () => {
    expect(POS_WITHHOLDING_TAX_FIELD).toBe('is_withholding_tax');
    expect(posTaxDataFields([])).toContain(POS_WITHHOLDING_TAX_FIELD);
  });
});

describe('account.tax.is_withholding_tax (l10n_account_withholding_tax/models/account_tax.py:13-16)', () => {
  test('the loaded Boolean is read as-is', () => {
    expect(isWithholdingTax({ is_withholding_tax: true })).toBe(true);
    expect(isWithholdingTax({ is_withholding_tax: false })).toBe(false);
  });

  test('an unset field reads false, like the Boolean default', () => {
    expect(isWithholdingTax({})).toBe(false);
  });
});
