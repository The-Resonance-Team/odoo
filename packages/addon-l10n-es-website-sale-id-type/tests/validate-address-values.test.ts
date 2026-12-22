import { describe, expect, test } from 'bun:test';

import {
  IDENTIFICATION_REQUIRED_MESSAGE,
  esIdTypeValidateAddressValues,
  type ValidateAddressValuesInput,
  type ValidateAddressValuesResult,
} from '@odoo/addon-l10n-es-website-sale-id-type';

// Ported from odoo-old/addons/l10n_es_website_sale_id_type/tests/test_checkout_identification.py
// and controllers/main.py:57-98 (Odoo 20 @ 67611077d3ee). The portal submit flow becomes a
// call to the pure validation with the same values; "redirectUrl" corresponds to no invalid
// field being added.
function input(overrides: Partial<ValidateAddressValuesInput> = {}): ValidateAddressValuesInput {
  return {
    vat: null,
    additionalIdentifiers: {},
    countryCode: 'US',
    countryGroupCodes: [],
    stateCode: 'CA',
    partnerStoredIdentifiers: {},
    addressType: 'billing',
    useDeliveryAsBilling: false,
    invalidFields: new Set(),
    missingFields: new Set(),
    errorMessages: [],
    l10nEsIdType: null,
    companyCountryCode: 'ES',
    orderAmountTotal: 100,
    simplifiedInvoiceLimit: 3000,
    euOssInstalled: false,
    ...overrides,
  };
}

function expectBlocked(result: ValidateAddressValuesResult, invalidField = 'vat'): void {
  expect(result.invalidFields).toEqual(new Set([invalidField]));
  expect(result.errorMessages).toEqual([IDENTIFICATION_REQUIRED_MESSAGE]);
}

function expectAllowed(result: ValidateAddressValuesResult): void {
  expect(result.invalidFields.size).toBe(0);
  expect(result.errorMessages).toEqual([]);
}

describe('_validate_address_values (main.py:57-98)', () => {
  test('test_non_eu_without_identification_is_blocked', () => {
    expectBlocked(esIdTypeValidateAddressValues(input()));
  });

  test('test_non_eu_with_vat_is_allowed', () => {
    expectAllowed(esIdTypeValidateAddressValues(input({ vat: 'US-123456' })));
  });

  test('test_non_eu_with_alternative_identifier_is_allowed', () => {
    expectAllowed(
      esIdTypeValidateAddressValues(input({ additionalIdentifiers: { ES_FOREIGN_ID: 'FID-1' } })),
    );
  });

  test('test_non_eu_resubmitted_identifiers_with_confirmed_documents_are_allowed', () => {
    const result = esIdTypeValidateAddressValues(
      input({
        vat: 'US-123456',
        additionalIdentifiers: { ES_PASSPORT: 'PP-1' },
        partnerStoredIdentifiers: { ES_PASSPORT: 'PP-1' },
      }),
    );
    expectAllowed(result);
    // Withheld from the portal checks and restored afterwards (main.py:64-79).
    expect(result.submittedIdentifiers).toEqual({});
    expect(result.unchangedIdentifiers).toEqual({ ES_PASSPORT: 'PP-1' });

    const selected = esIdTypeValidateAddressValues(
      input({
        vat: 'US-123456',
        additionalIdentifiers: { ES_PASSPORT: 'PP-1' },
        partnerStoredIdentifiers: { ES_PASSPORT: 'PP-1' },
        l10nEsIdType: 'ES_PASSPORT',
      }),
    );
    expectAllowed(selected);
  });

  test('a changed identifier is left for the portal checks', () => {
    const result = esIdTypeValidateAddressValues(
      input({
        additionalIdentifiers: { ES_PASSPORT: 'PP-2' },
        partnerStoredIdentifiers: { ES_PASSPORT: 'PP-1' },
      }),
    );
    expectAllowed(result);
    expect(result.submittedIdentifiers).toEqual({ ES_PASSPORT: 'PP-2' });
    expect(result.unchangedIdentifiers).toEqual({});
  });

  test('test_non_eu_empty_alternative_identifier_flags_selected_key', () => {
    expectBlocked(
      esIdTypeValidateAddressValues(
        input({ l10nEsIdType: 'ES_PASSPORT', additionalIdentifiers: { ES_PASSPORT: '' } }),
      ),
      'ES_PASSPORT',
    );
  });

  test('an unknown or missing selector key flags vat instead (main.py:90-91)', () => {
    for (const l10nEsIdType of [null, undefined, 'OTHER', 'ES_PASSPORT ']) {
      expectBlocked(esIdTypeValidateAddressValues(input({ l10nEsIdType })));
    }
  });

  test('test_canary_islands_requires_identification', () => {
    expectBlocked(
      esIdTypeValidateAddressValues(
        input({ countryCode: 'ES', countryGroupCodes: ['EU'], stateCode: 'GC' }),
      ),
    );
  });

  test('test_spain_mainland_does_not_require_identification', () => {
    expectAllowed(
      esIdTypeValidateAddressValues(
        input({ countryCode: 'ES', countryGroupCodes: ['EU'], stateCode: 'M' }),
      ),
    );
  });

  test('test_eu_country_does_not_require_identification (no OSS)', () => {
    expectAllowed(
      esIdTypeValidateAddressValues(
        input({ countryCode: 'BE', countryGroupCodes: ['EU'], euOssInstalled: false }),
      ),
    );
  });

  test('test_eu_country_requires_identification_with_oss', () => {
    expectBlocked(
      esIdTypeValidateAddressValues(
        input({ countryCode: 'BE', countryGroupCodes: ['EU'], euOssInstalled: true }),
      ),
    );
  });

  test('test_eu_country_with_vat_is_allowed_with_oss', () => {
    expectAllowed(
      esIdTypeValidateAddressValues(
        input({
          countryCode: 'BE',
          countryGroupCodes: ['EU'],
          euOssInstalled: true,
          vat: 'BE0477472701',
        }),
      ),
    );
  });

  test('test_spain_above_limit_with_alternative_identifier_is_allowed', () => {
    expectAllowed(
      esIdTypeValidateAddressValues(
        input({
          countryCode: 'ES',
          countryGroupCodes: ['EU'],
          stateCode: 'M',
          orderAmountTotal: 3100,
          l10nEsIdType: 'ES_FOREIGN_ID',
          additionalIdentifiers: { ES_FOREIGN_ID: 'FID-1' },
        }),
      ),
    );
  });

  test('test_spain_above_limit_without_identification_is_blocked', () => {
    expectBlocked(
      esIdTypeValidateAddressValues(
        input({
          countryCode: 'ES',
          countryGroupCodes: ['EU'],
          stateCode: 'M',
          orderAmountTotal: 3100,
          l10nEsIdType: 'ES_FOREIGN_ID',
          additionalIdentifiers: { ES_FOREIGN_ID: '' },
        }),
      ),
      'ES_FOREIGN_ID',
    );
  });

  test('a non-Spanish company never blocks (main.py:81)', () => {
    expectAllowed(esIdTypeValidateAddressValues(input({ companyCountryCode: 'FR' })));
  });

  test('only billing addresses are checked, unless delivery is used as billing (main.py:81)', () => {
    expectAllowed(esIdTypeValidateAddressValues(input({ addressType: 'delivery' })));
    expectBlocked(
      esIdTypeValidateAddressValues(input({ addressType: 'delivery', useDeliveryAsBilling: true })),
    );
  });

  test('super results are kept and the message is appended (main.py:75, 92-96)', () => {
    const result = esIdTypeValidateAddressValues(
      input({
        invalidFields: new Set(['phone']),
        missingFields: new Set(['street']),
        errorMessages: ['Base error'],
      }),
    );
    expect(result.invalidFields).toEqual(new Set(['phone', 'vat']));
    expect(result.missingFields).toEqual(new Set(['street']));
    expect(result.errorMessages).toEqual(['Base error', IDENTIFICATION_REQUIRED_MESSAGE]);
  });

  test('the message is the English source string', () => {
    expect(IDENTIFICATION_REQUIRED_MESSAGE).toBe(
      'An identification document is required for this order. Select its type (VAT, foreign ID, ' +
        'passport, residence certificate...) next to the Company field and fill it in.',
    );
  });

  test('the inputs are not mutated', () => {
    const invalidFields = new Set<string>();
    const errorMessages: string[] = [];
    const additionalIdentifiers = { ES_PASSPORT: '' };
    esIdTypeValidateAddressValues(input({ invalidFields, errorMessages, additionalIdentifiers }));
    expect(invalidFields.size).toBe(0);
    expect(errorMessages).toEqual([]);
    expect(additionalIdentifiers).toEqual({ ES_PASSPORT: '' });
  });
});
