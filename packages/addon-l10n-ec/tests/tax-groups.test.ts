import { describe, expect, test } from 'bun:test';

import {
  EC_TAX_GROUP_TYPES,
  EC_TAX_GROUP_TYPE_VALUES,
  ecTaxGroupTypeLabel,
} from '@odoo/addon-l10n-ec';

describe('account.tax.group l10n_ec_type (account_tax_group.py:9-27)', () => {
  test('declares the 17 Ecuadorian tax subtypes in Odoo order', () => {
    expect(EC_TAX_GROUP_TYPES).toHaveLength(17);
    expect(EC_TAX_GROUP_TYPES[0]).toEqual({ value: 'vat05', label: 'VAT 5%' });
    expect(EC_TAX_GROUP_TYPES[5]).toEqual({ value: 'vat15', label: 'VAT 15%' });
    expect(EC_TAX_GROUP_TYPES[16]).toEqual({ value: 'other', label: 'Others' });
  });

  test('every type used by the chart bundle is declared', () => {
    expect(EC_TAX_GROUP_TYPE_VALUES).toEqual(EC_TAX_GROUP_TYPES.map((type) => type.value).sort());
  });

  test('looks a label up by value', () => {
    expect(ecTaxGroupTypeLabel('vat15')).toBe('VAT 15%');
    expect(ecTaxGroupTypeLabel('ice')).toBe('Special Consumptions Tax (ICE)');
    expect(ecTaxGroupTypeLabel('nope')).toBeNull();
    expect(ecTaxGroupTypeLabel(null)).toBeNull();
  });
});
