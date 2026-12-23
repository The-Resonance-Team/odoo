import { describe, expect, test } from 'bun:test';

import { pintSgCustomizationId, pintSgExportInvoiceFilename } from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:25-27, 33-35.
// The invoice name is the cbc:ID of tests/expected_xmls/invoice.xml.

describe('PINT SG filename and customization id', () => {
  test('slashes of the move name become underscores (invoice.xml)', () => {
    expect(pintSgExportInvoiceFilename('INV/2019/00001')).toBe('INV_2019_00001_pint_sg.xml');
  });

  test('a name without slash is kept', () => {
    expect(pintSgExportInvoiceFilename('INV_1')).toBe('INV_1_pint_sg.xml');
  });

  test('billing has the PINT SG customization id', () => {
    expect(pintSgCustomizationId()).toBe('urn:peppol:pint:billing-1@sg-1');
    expect(pintSgCustomizationId('billing')).toBe('urn:peppol:pint:billing-1@sg-1');
  });

  test('self-billing has no PINT SG customization id (None)', () => {
    expect(pintSgCustomizationId('selfbilling')).toBeUndefined();
  });
});
