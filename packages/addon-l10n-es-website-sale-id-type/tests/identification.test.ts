import { describe, expect, test } from 'bun:test';

import {
  esEcommerceIdentificationRequired,
  esIsEuOssInstalled,
  type IdentificationRequiredInput,
} from '@odoo/addon-l10n-es-website-sale-id-type';

// Ported from odoo-old/addons/l10n_es_website_sale_id_type/tests/test_checkout_identification.py
// and models/res_partner.py:8-32 (Odoo 20 @ 67611077d3ee). Odoo runs these through the
// website checkout; the rewrite calls the pure decision with the same values.
function input(overrides: Partial<IdentificationRequiredInput> = {}): IdentificationRequiredInput {
  return {
    orderAmountTotal: 100,
    simplifiedInvoiceLimit: 3000,
    countryCode: 'ES',
    countryGroupCodes: ['EU'],
    stateCode: 'M', // Madrid, mainland Spain
    euOssInstalled: false,
    ...overrides,
  };
}

describe('EU OSS installation (res_partner.py:8-10)', () => {
  test('the l10n_eu_oss module name is what is looked up', () => {
    expect(esIsEuOssInstalled(['l10n_eu_oss'])).toBe(true);
    expect(esIsEuOssInstalled(['l10n_es', 'l10n_eu_oss', 'website_sale'])).toBe(true);
    expect(esIsEuOssInstalled(['l10n_es', 'website_sale'])).toBe(false);
    expect(esIsEuOssInstalled([])).toBe(false);
  });
});

describe('checkout identification requirement (res_partner.py:12-32)', () => {
  test('test_non_eu_without_identification_is_blocked: non-EU countries always require it', () => {
    expect(
      esEcommerceIdentificationRequired(input({ countryCode: 'US', countryGroupCodes: [] })),
    ).toBe(true);
    // Outside the EU the OSS module changes nothing (res_partner.py:30-31).
    expect(
      esEcommerceIdentificationRequired(
        input({ countryCode: 'US', countryGroupCodes: [], euOssInstalled: true }),
      ),
    ).toBe(true);
  });

  test('a country without groups is treated as outside the EU (res_partner.py:30)', () => {
    expect(
      esEcommerceIdentificationRequired(input({ countryCode: 'BE', countryGroupCodes: null })),
    ).toBe(true);
    expect(
      esEcommerceIdentificationRequired(input({ countryCode: 'BE', countryGroupCodes: ['EFTA'] })),
    ).toBe(true);
  });

  test('test_eu_country_does_not_require_identification: EU without OSS does not require it', () => {
    expect(
      esEcommerceIdentificationRequired(
        input({ countryCode: 'BE', countryGroupCodes: ['EU'], euOssInstalled: false }),
      ),
    ).toBe(false);
  });

  test('test_eu_country_requires_identification_with_oss: EU with OSS does (res_partner.py:32)', () => {
    expect(
      esEcommerceIdentificationRequired(
        input({ countryCode: 'BE', countryGroupCodes: ['EU'], euOssInstalled: true }),
      ),
    ).toBe(true);
  });

  test('test_spain_mainland_does_not_require_identification: mainland Spain is exempt', () => {
    expect(esEcommerceIdentificationRequired(input({ stateCode: 'M' }))).toBe(false);
    // Submitting Spain with no state at all (test_spain_mainland...) is also exempt.
    expect(esEcommerceIdentificationRequired(input({ stateCode: null }))).toBe(false);
    expect(esEcommerceIdentificationRequired(input({ stateCode: 'BI' }))).toBe(false);
  });

  test('test_canary_islands_requires_identification: the TAI exclusions require it', () => {
    for (const stateCode of ['GC', 'TF', 'CE', 'ME']) {
      expect(esEcommerceIdentificationRequired(input({ stateCode }))).toBe(true);
    }
  });

  test('above the simplified-invoice limit it is always required (res_partner.py:24)', () => {
    // test_spain_above_limit_without_identification_is_blocked uses 31 x 100 = 3100.
    expect(esEcommerceIdentificationRequired(input({ orderAmountTotal: 3100 }))).toBe(true);
    // The comparison is strict: exactly at the limit is still simplified.
    expect(esEcommerceIdentificationRequired(input({ orderAmountTotal: 3000 }))).toBe(false);
    expect(esEcommerceIdentificationRequired(input({ orderAmountTotal: 3000.01 }))).toBe(true);
  });

  test('without an order the amount is unknown, so it is required (res_partner.py:24)', () => {
    for (const orderAmountTotal of [null, undefined]) {
      expect(esEcommerceIdentificationRequired(input({ orderAmountTotal }))).toBe(true);
    }
  });

  test('a zero-total order is an order, not a missing one', () => {
    expect(
      esEcommerceIdentificationRequired(
        input({ orderAmountTotal: 0, countryCode: 'ES', stateCode: 'M' }),
      ),
    ).toBe(false);
  });

  test('no country below the limit is not an identification case (res_partner.py:26-27)', () => {
    expect(esEcommerceIdentificationRequired(input({ countryCode: null }))).toBe(false);
    expect(esEcommerceIdentificationRequired(input({ countryCode: '' }))).toBe(false);
  });
});
