import { describe, expect, test } from 'bun:test';

import {
  KE_ITEM_CODE_FILTERS,
  KE_ITEM_CODE_GROUP_BY_CONTEXT,
  KE_ITEM_CODE_SEARCH_FIELDS,
  KE_ITEM_TAX_RATES,
  KE_ITEM_TAX_RATE_VALUES,
  keItemCodeDisplayName,
  keItemCodeTaxRateDomain,
  keShowItemCodeField,
} from '@odoo/addon-l10n-ke';

describe('l10n_ke.item.code model (l10n_ke/models/l10n_ke_item_code.py)', () => {
  test('tax_rate selection keeps source order and labels', () => {
    expect(KE_ITEM_TAX_RATES).toEqual([
      { value: 'C', label: 'Zero Rated' },
      { value: 'E', label: 'Exempted' },
      { value: 'B', label: 'Taxable at 8%' },
      { value: 'A', label: 'Taxable at 16%' },
      { value: 'D', label: 'Special Category' },
    ]);
    expect(KE_ITEM_TAX_RATE_VALUES).toEqual(['C', 'E', 'B', 'A', 'D']);
  });

  test('name search reads code and description', () => {
    expect(KE_ITEM_CODE_SEARCH_FIELDS).toEqual(['code', 'description']);
  });

  test('display name joins code and description with one space', () => {
    expect(keItemCodeDisplayName('0001.11.00', 'Bovine Semen')).toBe('0001.11.00 Bovine Semen');
    expect(keItemCodeDisplayName(false, 'Only description')).toBe('False Only description');
    expect(keItemCodeDisplayName('0001.11.00', false)).toBe('0001.11.00 False');
    expect(keItemCodeDisplayName(false, false)).toBe('False False');
  });
});

describe('KRA item-code search view (l10n_ke/views/l10n_ke_item_code_views.xml)', () => {
  test('filters and grouping context are transcribed', () => {
    expect(KE_ITEM_CODE_FILTERS).toEqual([
      { name: 'type_exempted', label: 'Exempted', domain: [['tax_rate', '=', 'E']] },
      { name: 'type_zero_rated', label: 'Zero Rated', domain: [['tax_rate', '=', 'C']] },
      { name: 'type_eight_rated', label: 'Taxable at 8%', domain: [['tax_rate', '=', 'B']] },
    ]);
    expect(KE_ITEM_CODE_GROUP_BY_CONTEXT).toEqual({ group_by: 'tax_rate' });
  });
});

describe('account.tax KRA item-code field domain (l10n_ke/views/account_tax_views.xml:22)', () => {
  test('non-percent taxes get no domain', () => {
    expect(keItemCodeTaxRateDomain('fixed', 16)).toEqual([]);
    expect(keItemCodeTaxRateDomain('group', 0)).toEqual([]);
  });

  test('a zero amount accepts zero-rated, exempt and special codes', () => {
    expect(keItemCodeTaxRateDomain('percent', 0)).toEqual([['tax_rate', 'in', ['C', 'E', 'D']]]);
  });

  test('8 and 16 select their own rate code', () => {
    expect(keItemCodeTaxRateDomain('percent', 8)).toEqual([['tax_rate', 'in', ['B']]]);
    expect(keItemCodeTaxRateDomain('percent', 16)).toEqual([['tax_rate', 'in', ['A']]]);
  });

  test('any other amount selects unset tax_rate rows', () => {
    expect(keItemCodeTaxRateDomain('percent', 2)).toEqual([['tax_rate', 'in', [false]]]);
    expect(keItemCodeTaxRateDomain('percent', -2)).toEqual([['tax_rate', 'in', [false]]]);
    expect(keItemCodeTaxRateDomain('percent', 16.0000001)).toEqual([['tax_rate', 'in', [false]]]);
  });

  test('the field is visible only for Kenya', () => {
    expect(keShowItemCodeField('KE')).toBe(true);
    expect(keShowItemCodeField('UG')).toBe(false);
    expect(keShowItemCodeField(null)).toBe(false);
  });
});
