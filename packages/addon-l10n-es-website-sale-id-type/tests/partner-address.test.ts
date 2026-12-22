import { describe, expect, test } from 'bun:test';

import {
  VAT_FIELD,
  esHasIdentification,
  esIdTypeCheckBillingAddress,
  esIdTypeMandatoryBillingAddressFields,
  type CheckBillingAddressInput,
} from '@odoo/addon-l10n-es-website-sale-id-type';

// Ported from odoo-old/addons/l10n_es_website_sale_id_type/models/res_partner.py:34-52
// and the checkout tests (Odoo 20 @ 67611077d3ee).

describe('_l10n_es_has_identification (l10n_es/models/res_partner.py:75-82)', () => {
  test('a VAT identifies the partner', () => {
    expect(esHasIdentification({ hasVat: true })).toBe(true);
  });

  test('each alternative ES document identifies the partner', () => {
    for (const key of ['ES_FOREIGN_ID', 'ES_PASSPORT', 'ES_RES_CERT', 'ES_OTHER_ID']) {
      expect(esHasIdentification({ hasVat: false, additionalIdentifiers: { [key]: 'X-1' } })).toBe(
        true,
      );
    }
  });

  test('nothing at all is not an identification', () => {
    expect(esHasIdentification({ hasVat: false })).toBe(false);
    expect(esHasIdentification({ hasVat: false, additionalIdentifiers: null })).toBe(false);
    expect(
      esHasIdentification({
        hasVat: false,
        additionalIdentifiers: { ES_PASSPORT: '', OTHER: 'X' },
      }),
    ).toBe(false);
  });
});

describe('_get_mandatory_billing_address_fields (res_partner.py:34-40)', () => {
  test('a Spanish company drops VAT from the mandatory fields', () => {
    const fields = esIdTypeMandatoryBillingAddressFields({
      fieldNames: new Set(['name', 'email', 'vat']),
      companyCountryCode: 'ES',
    });
    expect([...fields].sort()).toEqual(['email', 'name']);
  });

  test('a non-Spanish company keeps the base result', () => {
    const base = new Set(['name', 'email', 'vat']);
    const fields = esIdTypeMandatoryBillingAddressFields({
      fieldNames: base,
      companyCountryCode: 'FR',
    });
    expect(fields).toEqual(base);
  });

  test("the input set is not mutated (Odoo mutates super's set)", () => {
    const base = new Set(['name', 'vat']);
    esIdTypeMandatoryBillingAddressFields({ fieldNames: base, companyCountryCode: 'ES' });
    expect([...base].sort()).toEqual(['name', 'vat']);
    expect(VAT_FIELD).toBe('vat');
  });
});

describe('_check_billing_address (res_partner.py:42-52)', () => {
  function input(overrides: Partial<CheckBillingAddressInput> = {}): CheckBillingAddressInput {
    return {
      baseCheck: true,
      companyCountryCode: 'ES',
      countryCode: 'US',
      countryGroupCodes: [],
      stateCode: 'CA',
      orderAmountTotal: 100,
      simplifiedInvoiceLimit: 3000,
      euOssInstalled: false,
      hasIdentification: false,
      ...overrides,
    };
  }

  test('a failed base check stays failed (res_partner.py:44-45)', () => {
    expect(esIdTypeCheckBillingAddress(input({ baseCheck: false, hasIdentification: true }))).toBe(
      false,
    );
  });

  test('a non-Spanish company does not add a requirement (res_partner.py:46-47)', () => {
    expect(esIdTypeCheckBillingAddress(input({ companyCountryCode: 'FR' }))).toBe(true);
  });

  test('when identification is not required the missing identifier is accepted', () => {
    expect(
      esIdTypeCheckBillingAddress(
        input({ countryCode: 'ES', stateCode: 'M', orderAmountTotal: 100 }),
      ),
    ).toBe(true);
  });

  test('when it is required, an identifier decides (res_partner.py:52)', () => {
    expect(esIdTypeCheckBillingAddress(input())).toBe(false);
    expect(esIdTypeCheckBillingAddress(input({ hasIdentification: true }))).toBe(true);
  });

  test('test_spain_above_limit_with_alternative_identifier_is_allowed: 3100 > 3000 needs a document', () => {
    const hasIdentification = esHasIdentification({
      hasVat: false,
      additionalIdentifiers: { ES_FOREIGN_ID: 'FID-1' },
    });
    expect(
      esIdTypeCheckBillingAddress(
        input({
          countryCode: 'ES',
          stateCode: 'M',
          orderAmountTotal: 3100,
          hasIdentification,
        }),
      ),
    ).toBe(true);
    expect(
      esIdTypeCheckBillingAddress(
        input({
          countryCode: 'ES',
          stateCode: 'M',
          orderAmountTotal: 3100,
          hasIdentification: false,
        }),
      ),
    ).toBe(false);
  });

  test('EU with OSS needs an identifier, EU without OSS does not', () => {
    const be = { countryCode: 'BE', countryGroupCodes: ['EU'] };
    expect(esIdTypeCheckBillingAddress(input({ ...be, euOssInstalled: false }))).toBe(true);
    expect(esIdTypeCheckBillingAddress(input({ ...be, euOssInstalled: true }))).toBe(false);
  });
});
