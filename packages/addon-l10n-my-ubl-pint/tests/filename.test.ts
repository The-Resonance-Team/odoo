import { describe, expect, test } from 'bun:test';

import { pintMyCustomizationId, pintMyExportInvoiceFilename } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:15-17, 51-53.
// The invoice name is the cbc:ID of tests/expected_xmls/invoice_no_taxes.xml.

describe('PINT MY filename and customization id', () => {
  test('slashes of the move name become underscores (invoice_no_taxes.xml)', () => {
    expect(pintMyExportInvoiceFilename('INV/2019/00001')).toBe('INV_2019_00001_pint_my.xml');
  });

  test('a name without slash is kept', () => {
    expect(pintMyExportInvoiceFilename('INV_1')).toBe('INV_1_pint_my.xml');
  });

  test('billing has the PINT MY customization id', () => {
    expect(pintMyCustomizationId()).toBe('urn:peppol:pint:billing-1@my-1');
    expect(pintMyCustomizationId('billing')).toBe('urn:peppol:pint:billing-1@my-1');
  });

  test('self-billing has no PINT MY customization id (None)', () => {
    expect(pintMyCustomizationId('selfbilling')).toBeUndefined();
  });
});
