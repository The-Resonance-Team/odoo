// Ported from odoo-old/addons/l10n_it_edi_sale/models/sale_order.py:33-37 and
// odoo-old/addons/l10n_it_edi/models/res_partner.py:34-37 (Odoo 20 @
// 67611077d3ee). The Odoo sale tests use l10n_it_edi's `italian_partner_b`
// (tests/common.py:80-90: country IT, l10n_it_pa_index '123456').
import { describe, expect, test } from 'bun:test';

import { computeSaleOrderPartnerPa, isPublicAdministration } from '../index';

describe('_compute_l10n_it_partner_pa (sale_order.py:33-37)', () => {
  test('an Italian partner with a 6-character destination code is PA', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: '123456' })).toBe(true);
  });

  test('a 7-character destination code marks PA even without the 6-character match', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: '1234567' })).toBe(true);
  });

  test('a 7-character code counts for a non-Italian partner too', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'FR', paIndex: '1234567' })).toBe(true);
  });

  test('a non-Italian partner with a 6-character code is not PA', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'FR', paIndex: '123456' })).toBe(false);
  });

  test('an Italian partner with another code length is not PA', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: '12345' })).toBe(false);
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: '12345678' })).toBe(false);
  });

  test('an empty partner recordset is false', () => {
    expect(computeSaleOrderPartnerPa(null)).toBe(false);
    expect(computeSaleOrderPartnerPa(undefined)).toBe(false);
  });

  test('a missing or empty destination code is false', () => {
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT' })).toBe(false);
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: '' })).toBe(false);
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: false })).toBe(false);
    expect(computeSaleOrderPartnerPa({ countryCode: 'IT', paIndex: null })).toBe(false);
  });

  test('the country is required for the public-administration branch', () => {
    expect(computeSaleOrderPartnerPa({ paIndex: '123456' })).toBe(false);
  });
});

describe('_l10n_it_edi_is_public_administration (res_partner.py:34-37)', () => {
  test('Italian and exactly 6 characters', () => {
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: '123456' })).toBe(true);
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: '1234567' })).toBe(false);
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: '12345' })).toBe(false);
    expect(isPublicAdministration({ countryCode: 'IT', paIndex: null })).toBe(false);
    expect(isPublicAdministration({ countryCode: 'DE', paIndex: '123456' })).toBe(false);
  });
});
