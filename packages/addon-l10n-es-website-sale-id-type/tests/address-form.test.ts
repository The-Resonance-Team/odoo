import { describe, expect, test } from 'bun:test';

import {
  esIdTypeAddressFormValues,
  esIdTypeCreateOrUpdateAddressFormData,
  type AddressFormValuesInput,
  type EsIdTypeMetadata,
} from '@odoo/addon-l10n-es-website-sale-id-type';

// Ported from odoo-old/addons/l10n_es_website_sale_id_type/controllers/main.py:12-55
// and tests/test_checkout_identification.py (Odoo 20 @ 67611077d3ee).

const METADATA: Record<string, EsIdTypeMetadata> = {
  OTHER: { label: 'Other' },
  ES_OTHER_ID: { label: 'Other supporting document' },
  ES_PASSPORT: { label: 'Passport' },
  ES_FOREIGN_ID: { label: 'Country of residence ID document' },
};

function formValues(overrides: Partial<AddressFormValuesInput> = {}): AddressFormValuesInput {
  return {
    isUsedAsBilling: true,
    companyCountryCode: 'ES',
    vatLabel: null,
    allAdditionalIdentifiersMetadata: METADATA,
    partnerVat: null,
    partnerAdditionalIdentifiers: {},
    renderedAdditionalIdentifiers: {},
    ...overrides,
  };
}

describe('_prepare_address_form_values (main.py:12-46)', () => {
  test('only billing addresses of Spanish companies get the selector (main.py:15-16)', () => {
    expect(esIdTypeAddressFormValues(formValues({ isUsedAsBilling: false }))).toBeNull();
    expect(esIdTypeAddressFormValues(formValues({ companyCountryCode: 'FR' }))).toBeNull();
  });

  test('VAT is folded in first and options follow selector order (main.py:18-24)', () => {
    const update = esIdTypeAddressFormValues(formValues())!;
    expect(Object.keys(update.idTypeMetadata)).toEqual([
      'vat',
      'ES_FOREIGN_ID',
      'ES_PASSPORT',
      'ES_OTHER_ID',
    ]);
    expect(update.idTypeMetadata.vat).toEqual({ label: 'VAT' });
    expect(update.idTypeMetadata.ES_PASSPORT).toEqual({ label: 'Passport' });
  });

  test('the VAT label uses the rendering value, falling back to VAT (main.py:19)', () => {
    expect(esIdTypeAddressFormValues(formValues({ vatLabel: 'NIF' }))!.idTypeMetadata.vat).toEqual({
      label: 'NIF',
    });
    expect(esIdTypeAddressFormValues(formValues({ vatLabel: '' }))!.idTypeMetadata.vat).toEqual({
      label: 'VAT',
    });
  });

  test('the form opens on the first stored identifier in selector order (main.py:26-33)', () => {
    const withVat = esIdTypeAddressFormValues(
      formValues({
        partnerVat: 'ESB12345678',
        partnerAdditionalIdentifiers: { ES_PASSPORT: 'PP-1' },
      }),
    )!;
    expect(withVat.currentKey).toBe('vat');
    expect(withVat.currentValue).toBe('ESB12345678');

    // ES_FOREIGN_ID comes before ES_PASSPORT in the selector, not in the metadata.
    const alternatives = esIdTypeAddressFormValues(
      formValues({
        partnerAdditionalIdentifiers: { ES_PASSPORT: 'PP-1', ES_FOREIGN_ID: 'FID-1' },
      }),
    )!;
    expect(alternatives.currentKey).toBe('ES_FOREIGN_ID');
    expect(alternatives.currentValue).toBe('FID-1');
  });

  test('no stored identifier opens on VAT with no value', () => {
    const update = esIdTypeAddressFormValues(formValues())!;
    expect(update.currentKey).toBe('vat');
    expect(update.currentValue).toBeNull();
  });

  test('the selector identifiers are not rendered as hidden inputs (main.py:35-41)', () => {
    const update = esIdTypeAddressFormValues(
      formValues({
        renderedAdditionalIdentifiers: {
          vat: 'ESB1',
          ES_PASSPORT: 'PP-1',
          ES_OTHER_ID: 'OID-1',
          OTHER: 'X',
        },
      }),
    )!;
    expect(update.partnerAdditionalIdentifiers).toEqual({ vat: 'ESB1', OTHER: 'X' });
  });
});

describe('_create_or_update_address (main.py:48-55)', () => {
  test('without the selector the form data is unchanged', () => {
    expect(
      esIdTypeCreateOrUpdateAddressFormData({
        partnerAdditionalIdentifiers: { ES_PASSPORT: 'PP-1' },
        formData: { ES_FOREIGN_ID: 'FID-1' },
      }),
    ).toEqual({ ES_FOREIGN_ID: 'FID-1' });
  });

  test('test_switching_id_type_keeps_previous_identifier: stored identifiers are resubmitted', () => {
    expect(
      esIdTypeCreateOrUpdateAddressFormData({
        partnerAdditionalIdentifiers: { ES_PASSPORT: 'PP-1' },
        formData: { l10n_es_id_type: 'ES_FOREIGN_ID', ES_FOREIGN_ID: 'FID-1' },
      }),
    ).toEqual({
      l10n_es_id_type: 'ES_FOREIGN_ID',
      ES_FOREIGN_ID: 'FID-1',
      ES_PASSPORT: 'PP-1',
    });
  });

  test('test_submitted_identifier_keeps_other_stored_identifiers: submitted keys win', () => {
    // setdefault semantics: an existing key, even an empty submitted one, is not overwritten.
    expect(
      esIdTypeCreateOrUpdateAddressFormData({
        partnerAdditionalIdentifiers: { ES_RES_CERT: 'RC-1', ES_OTHER_ID: 'OID-1' },
        formData: { l10n_es_id_type: 'ES_OTHER_ID', ES_OTHER_ID: '' },
      }),
    ).toEqual({ l10n_es_id_type: 'ES_OTHER_ID', ES_OTHER_ID: '', ES_RES_CERT: 'RC-1' });
  });

  test('no partner means nothing to resubmit, and the input is not mutated', () => {
    const formData = { l10n_es_id_type: 'ES_PASSPORT', ES_PASSPORT: 'PP-1' };
    const result = esIdTypeCreateOrUpdateAddressFormData({
      partnerAdditionalIdentifiers: null,
      formData,
    });
    expect(result).toEqual(formData);
    expect(result).not.toBe(formData);
    expect(formData).toEqual({ l10n_es_id_type: 'ES_PASSPORT', ES_PASSPORT: 'PP-1' });
  });
});
