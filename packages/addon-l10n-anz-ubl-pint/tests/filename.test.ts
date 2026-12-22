import { describe, expect, test } from 'bun:test';

import {
  PINT_ANZ_CUSTOMIZATION_ID,
  PINT_ANZ_PROFILE_ID,
  pintAnzCustomizationId,
  pintAnzExportInvoiceFilename,
} from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py.

describe('PINT A-NZ filename and customization id', () => {
  test('the move name is slugged and suffixed (:23-25)', () => {
    // expected_xmls/invoice.xml has cbc:ID INV/18-19/0001.
    expect(pintAnzExportInvoiceFilename('INV/18-19/0001')).toBe('INV_18-19_0001_pint_anz.xml');
    expect(pintAnzExportInvoiceFilename('INV_1')).toBe('INV_1_pint_anz.xml');
  });

  test('only the billing process has a customization id (:27-29)', () => {
    expect(pintAnzCustomizationId()).toBe('urn:peppol:pint:billing-1@aunz-1');
    expect(pintAnzCustomizationId('billing')).toBe(PINT_ANZ_CUSTOMIZATION_ID);
    expect(pintAnzCustomizationId('selfbilling')).toBeUndefined();
  });

  test('the constants are the ones in the expected XML', () => {
    expect(PINT_ANZ_CUSTOMIZATION_ID).toBe('urn:peppol:pint:billing-1@aunz-1');
    expect(PINT_ANZ_PROFILE_ID).toBe('urn:peppol:bis:billing');
  });
});
