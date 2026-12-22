import { describe, expect, test } from 'bun:test';

import {
  E164_PATTERN,
  exportDocumentConstraints,
  formatPhoneNumber,
  requiredPartnerFieldError,
  validationConstraintKey,
  validationErrorMessage,
  type ConstraintPartner,
  type DocumentConstraintsInput,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// _export_myinvois_document_constraints :570-648 and
// _l10n_my_edi_make_validation_error :650-724 (Odoo 20 @ 67611077d3ee).
// Odoo walks the generated XML nodes; the rewrite passes the same values
// through a plain snapshot.

const partner = (overrides: Partial<ConstraintPartner> = {}): ConstraintPartner => ({
  id: 10,
  name: 'Partner',
  displayName: 'Partner',
  phone: '+60123456789',
  identificationType: 'BRN',
  identificationNumber: '202001234567',
  sstRegistrationNumber: null,
  industrialClassificationCode: '01111',
  hasState: true,
  city: 'Main city',
  hasCountry: true,
  street: 'Street',
  ...overrides,
});

const baseInput = (
  overrides: Partial<DocumentConstraintsInput> = {},
): DocumentConstraintsInput => ({
  supplier: partner({ id: 1, displayName: 'Company' }),
  customer: partner({ id: 2, displayName: 'Customer' }),
  documentName: 'INV/1',
  documentId: 'INV/1',
  documentRecordId: 5,
  documentDisplayName: 'INV/1',
  documentTypeCode: '01',
  isConsolidated: false,
  partyIdentificationValues: ['C1', '202001234568'],
  lines: [{ id: '1', name: 'Line 1', classificationCode: '001', taxCategories: [{ code: '01' }] }],
  ...overrides,
});

describe('phone formatting and E.164 (account_edi_xml_ubl_my.py:41, 830-835)', () => {
  test('spaces, parentheses and dashes are removed', () => {
    expect(formatPhoneNumber('+60 12-345 (6789)')).toBe('+60123456789');
    expect(formatPhoneNumber(null)).toBe('');
    expect(formatPhoneNumber('NA')).toBe('NA');
  });

  test('the E.164 pattern', () => {
    expect(E164_PATTERN.test('+60123456789')).toBe(true);
    expect(E164_PATTERN.test('60123456789')).toBe(false);
    expect(E164_PATTERN.test('+0123456789')).toBe(false);
    expect(E164_PATTERN.test('+1234567890123456')).toBe(false);
  });
});

describe('validation messages (account_edi_xml_ubl_my.py:650-724)', () => {
  test('messages interpolate their values', () => {
    expect(
      validationErrorMessage('industrial_classification_required', { companyName: 'Company' }),
    ).toBe('The industrial classification must be defined on company: Company');
    expect(validationErrorMessage('tax_ids_required', { lineName: 'Line 1' })).toBe(
      "You must set a tax on the line : Line 1.\nIf taxes are not applicable, please set a 0%% tax with a tax type 'Not Applicable'.",
    );
  });

  test('unknown codes have no message', () => {
    expect(validationErrorMessage('nope')).toBeUndefined();
  });

  test('keys and required-field messages follow Odoo', () => {
    expect(validationConstraintKey('supplier', 'required_id')).toBe(
      'myinvois_supplier_required_id',
    );
    expect(validationConstraintKey(5, 'document_id_too_long')).toBe(
      'myinvois_5_document_id_too_long',
    );
    expect(requiredPartnerFieldError('Name', 'Company')).toBe(
      "The field 'Name' is required on Company.",
    );
  });
});

describe('export constraints (account_edi_xml_ubl_my.py:570-648)', () => {
  test('a valid document has no constraint', () => {
    expect(exportDocumentConstraints(baseInput())).toEqual({});
  });

  test('required names', () => {
    expect(
      exportDocumentConstraints(
        baseInput({
          supplier: partner({ name: '', displayName: 'Company' }),
          customer: partner({ name: '', displayName: 'Customer' }),
        }),
      ),
    ).toMatchObject({
      myinvois_supplier_name_required: "The field 'Name' is required on Company.",
      myinvois_customer_name_required: "The field 'Name' is required on Customer.",
    });
    expect(exportDocumentConstraints(baseInput({ documentName: '' }))).toHaveProperty(
      'myinvois_document_name_required',
    );
  });

  test('the supplier industrial classification is required', () => {
    expect(
      exportDocumentConstraints(
        baseInput({ supplier: partner({ industrialClassificationCode: null }) }),
      ),
    ).toHaveProperty('myinvois_supplier_industrial_classification_required');
  });

  test('phone numbers follow the E.164 format after cleanup', () => {
    expect(
      exportDocumentConstraints(baseInput({ customer: partner({ phone: '+60 12-345 6789' }) })),
    ).not.toHaveProperty('myinvois_customer_phone_number_format');
    expect(
      exportDocumentConstraints(baseInput({ customer: partner({ phone: '123' }) })),
    ).toHaveProperty('myinvois_customer_phone_number_format');
    // 'NA' is allowed as-is.
    expect(exportDocumentConstraints(baseInput({ customer: partner({ phone: 'NA' }) }))).toEqual(
      {},
    );
    // Odoo's branch order reports a missing phone as a format error; the
    // phone_number_required branch is unreachable there.
    const missing = exportDocumentConstraints(baseInput({ customer: partner({ phone: null }) }));
    expect(missing).toHaveProperty('myinvois_customer_phone_number_format');
    expect(missing).not.toHaveProperty('myinvois_customer_phone_number_required');
  });

  test('identification type and number are both required', () => {
    expect(
      exportDocumentConstraints(
        baseInput({
          customer: partner({
            identificationType: null,
            commercialPartnerDisplayName: 'Customer Commercial',
          }),
        }),
      ),
    ).toMatchObject({
      myinvois_customer_required_id:
        "The following partner's identification type or number is missing: Customer Commercial",
    });
  });

  test('state, city, country and street', () => {
    const result = exportDocumentConstraints(
      baseInput({
        customer: partner({ hasState: false, city: null, hasCountry: false, street: null }),
      }),
    );
    expect(Object.keys(result).sort()).toEqual([
      'myinvois_customer_no_city',
      'myinvois_customer_no_country',
      'myinvois_customer_no_state',
      'myinvois_customer_no_street',
    ]);
  });

  test('at most two SST numbers', () => {
    expect(
      exportDocumentConstraints(baseInput({ customer: partner({ sstRegistrationNumber: 'A;B' }) })),
    ).toEqual({});
    expect(
      exportDocumentConstraints(
        baseInput({ customer: partner({ sstRegistrationNumber: 'A;B;C' }) }),
      ),
    ).toHaveProperty('myinvois_customer_too_many_sst');
  });

  test('line classification, tax and exemption reason', () => {
    expect(
      exportDocumentConstraints(
        baseInput({ lines: [{ id: '1', name: 'Line 1', taxCategories: [] }] }),
      ),
    ).toMatchObject({
      myinvois_1_class_code_required:
        'You must set a classification code either on the line itself or on the product of line: Line 1',
      myinvois_1_tax_ids_required: expect.stringContaining(
        'You must set a tax on the line : Line 1.',
      ),
    });

    const exempt = [{ code: 'E', exemptionReason: null }];
    expect(
      exportDocumentConstraints(
        baseInput({
          lines: [{ id: '1', name: 'Line 1', classificationCode: '001', taxCategories: exempt }],
        }),
      ),
    ).toHaveProperty('myinvois_1_tax_exemption_required');
    expect(
      exportDocumentConstraints(
        baseInput({
          isConsolidated: true,
          lines: [{ id: '1', name: 'Line 1', classificationCode: '001', taxCategories: exempt }],
        }),
      ),
    ).toHaveProperty('myinvois_1_tax_exemption_required_on_tax');
    expect(
      exportDocumentConstraints(
        baseInput({
          lines: [
            {
              id: '1',
              name: 'Line 1',
              classificationCode: '001',
              taxCategories: [{ code: 'E', exemptionReason: 'Exempt' }],
            },
          ],
        }),
      ),
    ).toEqual({});
  });

  test('code 004 and the General Public TIN imply each other', () => {
    const line004 = [
      { id: '1', name: 'Line 1', classificationCode: '004', taxCategories: [{ code: '01' }] },
    ];
    expect(exportDocumentConstraints(baseInput({ lines: line004 }))).toHaveProperty(
      'myinvois_2_missing_general_public',
    );
    expect(
      exportDocumentConstraints(
        baseInput({ lines: line004, partyIdentificationValues: ['EI00000000010', 'NA'] }),
      ),
    ).toEqual({});

    expect(
      exportDocumentConstraints(baseInput({ partyIdentificationValues: ['EI00000000010', 'NA'] })),
    ).toHaveProperty('myinvois_2_general_public_requires_004');
  });

  test('the document id is limited to 50 characters', () => {
    expect(exportDocumentConstraints(baseInput({ documentId: 'B'.repeat(50) }))).toEqual({});
    expect(exportDocumentConstraints(baseInput({ documentId: 'B'.repeat(51) }))).toMatchObject({
      myinvois_5_document_id_too_long:
        'The "Bill Reference" for INV/1 exceeds the maximum limit of 50 characters.',
    });
  });
});
