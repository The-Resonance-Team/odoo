import { describe, expect, test } from 'bun:test';

import { myComputeIsCompany } from '@odoo/addon-l10n-my';

// Vectors transcribed from l10n_my/tests/test_res_partner.py:13-45 and the
// override in l10n_my/models/res_partner.py:7-11.
describe('myComputeIsCompany (res_partner.py:7-11)', () => {
  test('the Odoo partner_a: a MY Tax ID starting with IG is an individual', () => {
    expect(myComputeIsCompany({ countryCode: 'MY', isCompany: true, vat: 'IG115002000' })).toBe(
      false,
    );
  });

  test('the Odoo partner_b: a MY Tax ID not starting with IG stays a company', () => {
    expect(myComputeIsCompany({ countryCode: 'MY', isCompany: true, vat: 'C20880050010' })).toBe(
      true,
    );
  });

  test('the IG check is case-insensitive (Odoo upper-cases the Tax ID)', () => {
    expect(myComputeIsCompany({ countryCode: 'MY', isCompany: true, vat: 'ig115002000' })).toBe(
      false,
    );
  });

  test('a non-MY partner is untouched even with an IG Tax ID', () => {
    expect(myComputeIsCompany({ countryCode: 'ID', isCompany: true, vat: 'IG115002000' })).toBe(
      true,
    );
    expect(myComputeIsCompany({ countryCode: null, isCompany: true, vat: 'IG115002000' })).toBe(
      true,
    );
  });

  test('an individual stays an individual', () => {
    expect(myComputeIsCompany({ countryCode: 'MY', isCompany: false, vat: 'IG115002000' })).toBe(
      false,
    );
  });

  test('a null Tax ID is treated as not matching (Odoo base implies has_vat)', () => {
    // The base compute only sets is_company with has_vat, so Odoo never sees
    // this pair; the port returns the base value instead of raising.
    expect(myComputeIsCompany({ countryCode: 'MY', isCompany: true, vat: null })).toBe(true);
  });
});
