import { describe, expect, test } from 'bun:test';

import {
  AR_MASTER_DATA_UNLINK_ERROR,
  arUnlinkErrorMessage,
  posDataFields,
  showAfipResponsibilityField,
} from '@odoo/addon-l10n-ar-pos';

// Ported from odoo-old/addons/l10n_ar_pos/models/res_partner.py:9-21 and
// views/res_partner_views.xml:7-10 (Odoo 20 @ 67611077d3ee).

describe('POS partner fields (res_partner.py:16-21)', () => {
  test('an Argentine company also loads the AFIP responsibility type', () => {
    expect(posDataFields(['vat'], 'AR')).toEqual(['vat', 'l10n_ar_afip_responsibility_type_id']);
  });

  test('any other or unset country keeps the base fields', () => {
    expect(posDataFields(['vat'], 'UY')).toEqual(['vat']);
    expect(posDataFields(['vat'], null)).toEqual(['vat']);
  });

  test('the input list is not mutated', () => {
    const fields = ['vat'];
    posDataFields(fields, 'AR');
    expect(fields).toEqual(['vat']);
  });
});

describe('master data unlink check (res_partner.py:9-14)', () => {
  test('deleting the anonymous final consumer is refused', () => {
    expect(arUnlinkErrorMessage([9n], 9n)).toBe('Deleting this partner is not allowed.');
    expect(AR_MASTER_DATA_UNLINK_ERROR).toBe('Deleting this partner is not allowed.');
  });

  test('the protected id is found among several ids', () => {
    expect(arUnlinkErrorMessage([1n, 9n, 2n], 9n)).toBe('Deleting this partner is not allowed.');
  });

  test('other partners may be deleted', () => {
    expect(arUnlinkErrorMessage([1n, 2n], 9n)).toBeNull();
    expect(arUnlinkErrorMessage([], 9n)).toBeNull();
  });
});

describe('AFIP responsibility field visibility (res_partner_views.xml:9)', () => {
  test('shown when Argentina is among the fiscal country codes', () => {
    expect(showAfipResponsibilityField('AR')).toBe(true);
    expect(showAfipResponsibilityField('UY,AR')).toBe(true);
  });

  test('hidden otherwise', () => {
    expect(showAfipResponsibilityField('UY')).toBe(false);
    expect(showAfipResponsibilityField('')).toBe(false);
  });

  test('Odoo tests a substring of the comma-joined Char, so MAR contains AR', () => {
    expect(showAfipResponsibilityField('MAR')).toBe(true);
  });
});
