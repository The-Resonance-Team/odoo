// The direct XML value assertions of the Odoo 20 UBL/CII tests, transcribed
// from the test files: the values Odoo reads with etree.find(...).
//
// getCustomizationId comes from the already ported
// @odoo/addon-account-edi-ubl-cii, so the expected Peppol ids are not copied
// here twice.

import { getCustomizationId } from '@odoo/addon-account-edi-ubl-cii';
import type { PeppolCustomizationFormat } from '@odoo/addon-account-edi-ubl-cii';

import type { DocumentValueExpectation } from '../document-values';

export interface DocumentValueCase {
  readonly id: string;
  readonly source: string;
  readonly fixture: string;
  readonly expectations: readonly DocumentValueExpectation[];
}

function customizationId(format: PeppolCustomizationFormat): string {
  const id = getCustomizationId(format);
  if (!id) {
    throw new Error(`No customization id for ${format}`);
  }
  return id;
}

export const DOCUMENT_VALUE_CASES: readonly DocumentValueCase[] = [
  {
    id: 'TestUBLBE.test_import_export_invoice_xml',
    source: 'test_xml_ubl_be.py test_import_export_invoice_xml',
    fixture: 'from_odoo/bis3_out_invoice.xml',
    expectations: [
      { path: '{*}ProfileID', expectedText: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0' },
      { path: '{*}CustomizationID', expectedText: customizationId('ubl_bis3') },
      { path: './/{*}Country/{*}IdentificationCode', present: true },
      { path: './/{*}Country/{*}Name', absent: true },
    ],
  },
  {
    id: 'TestUBLDE.test_import_export_invoice_xml',
    source: 'test_xml_ubl_de.py test_import_export_invoice_xml',
    fixture: 'from_odoo/xrechnung_ubl_out_invoice.xml',
    expectations: [
      { path: '{*}BuyerReference', expectedText: '123456789' },
      { path: '{*}CustomizationID', expectedText: customizationId('xrechnung') },
    ],
  },
];
