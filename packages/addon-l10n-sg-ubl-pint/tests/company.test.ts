import { describe, expect, test } from 'bun:test';

import { PINT_SG_DOCUMENT_TYPES, addPintSgDocumentTypes } from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/res_company.py:8-16.

const BASE = {
  default: {
    'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0::2.1':
      'Peppol BIS Billing UBL Invoice V3',
  },
};

describe('PINT SG Peppol document types', () => {
  test('the two PINT SG document types', () => {
    expect(PINT_SG_DOCUMENT_TYPES).toEqual({
      'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:billing-1@sg-1::2.1':
        'SG PINT Invoice',
      'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:billing-1@sg-1::2.1':
        'SG PINT CreditNote',
    });
  });

  test('the module entry is added next to the others', () => {
    const result = addPintSgDocumentTypes(BASE);
    expect(result['l10n_sg_ubl_pint']).toEqual(PINT_SG_DOCUMENT_TYPES);
    expect(result['default']).toEqual(BASE.default);
  });

  test('the input map is not mutated', () => {
    const input = { ...BASE };
    addPintSgDocumentTypes(input);
    expect(input).not.toHaveProperty('l10n_sg_ubl_pint');
  });

  test('an existing l10n_sg_ubl_pint entry is replaced, not merged', () => {
    const result = addPintSgDocumentTypes({ l10n_sg_ubl_pint: { old: 'type' } });
    expect(result['l10n_sg_ubl_pint']).toEqual(PINT_SG_DOCUMENT_TYPES);
  });
});
