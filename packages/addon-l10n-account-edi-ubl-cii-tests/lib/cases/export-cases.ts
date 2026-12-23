// The export and filename cases of Odoo 20 l10n_account_edi_ubl_cii_tests,
// transcribed from its test files. Each export case pairs an expected fixture
// with the xpaths the test applies to it; each filename case records the
// literal suffix Odoo asserts on the attachment name.

import type { UblCiiExportFormat } from '@odoo/addon-account-edi-ubl-cii';

import type { XpathKind } from './export-xpaths';

export interface ExportCase {
  readonly id: string;
  readonly source: string;
  readonly fixture: string;
  readonly xpaths: XpathKind | null;
  /** Number of document lines the xpaths patch; Odoo writes one per line. */
  readonly lineCount?: number;
}

export const EXPORT_CASES: readonly ExportCase[] = [
  {
    id: 'TestUBLAU.test_export_import_invoice',
    source: 'test_xml_ubl_au.py',
    fixture: 'from_odoo/a_nz_out_invoice.xml',
    xpaths: 'ubl_invoice',
  },
  {
    id: 'TestUBLAU.test_export_import_refund',
    source: 'test_xml_ubl_au.py',
    fixture: 'from_odoo/a_nz_out_refund.xml',
    xpaths: 'ubl_refund',
  },
  {
    id: 'TestUBLBE.test_export_import_invoice',
    source: 'test_xml_ubl_be.py',
    fixture: 'from_odoo/bis3_out_invoice.xml',
    xpaths: 'ubl_invoice',
  },
  {
    id: 'TestUBLBE.test_export_import_refund',
    source: 'test_xml_ubl_be.py',
    fixture: 'from_odoo/bis3_out_refund.xml',
    xpaths: 'ubl_refund',
  },
  {
    id: 'TestUBLDE.test_export_import_invoice',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/zugferd_out_invoice.xml',
    xpaths: null,
  },
  {
    id: 'TestUBLDE.test_export_import_invoice_xrechnung',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/xrechnung_ubl_out_invoice.xml',
    xpaths: 'ubl_invoice',
  },
  {
    id: 'TestUBLDE.test_export_import_invoice_without_vat_and_routing_endpoint',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/zugferd_out_invoice_without_vat.xml',
    xpaths: null,
  },
  {
    id: 'TestUBLDE.test_export_import_refund',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/zugferd_out_refund.xml',
    xpaths: null,
  },
  {
    id: 'TestUBLDE.test_export_import_invoice_global_location_number',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/zugferd_out_invoice_gln.xml',
    xpaths: null,
  },
  {
    id: 'TestUBLDE.test_export_import_refund_xrehnung',
    source: 'test_xml_ubl_de.py',
    fixture: 'from_odoo/xrechnung_ubl_out_refund.xml',
    xpaths: 'ubl_refund',
  },
  {
    id: 'TestUBLNL.test_export_import_invoice',
    source: 'test_xml_ubl_nl.py',
    fixture: 'from_odoo/nlcius_out_invoice.xml',
    xpaths: 'ubl_invoice',
  },
  {
    id: 'TestUBLNL.test_export_import_refund',
    source: 'test_xml_ubl_nl.py',
    fixture: 'from_odoo/nlcius_out_refund.xml',
    xpaths: 'ubl_refund',
  },
  {
    id: 'TestUBLSG.test_export_import_invoice',
    source: 'test_xml_ubl_sg.py',
    fixture: 'from_odoo/sg_out_invoice.xml',
    xpaths: 'ubl_invoice',
    lineCount: 2,
  },
  {
    id: 'TestUBLSG.test_export_import_refund',
    source: 'test_xml_ubl_sg.py',
    fixture: 'from_odoo/sg_out_refund.xml',
    xpaths: 'ubl_refund',
    lineCount: 2,
  },
  {
    id: 'TestCIIFR.test_export_import_invoice',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_out_invoice.xml',
    xpaths: 'cii_invoice',
  },
  {
    id: 'TestCIIFR.test_export_import_refund',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_out_refund.xml',
    xpaths: 'cii_refund',
  },
  {
    id: 'TestCIIFR.test_export_tax_included',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_out_invoice_tax_incl.xml',
    xpaths: 'cii_invoice',
  },
  {
    id: 'TestCIIFR.test_export_with_fixed_taxes_case1',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_ecotaxes_case1.xml',
    xpaths: null,
  },
  {
    id: 'TestCIIFR.test_export_with_fixed_taxes_case2',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_ecotaxes_case2.xml',
    xpaths: null,
  },
  {
    id: 'TestCIIFR.test_export_with_fixed_taxes_case3',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_ecotaxes_case3.xml',
    xpaths: null,
  },
  {
    id: 'TestCIIFR.test_facturx_has_no_negative_lines',
    source: 'test_xml_cii_fr.py',
    fixture: 'from_odoo/facturx_positive_discount_price_unit.xml',
    xpaths: null,
  },
];

export interface FilenameCase {
  readonly id: string;
  readonly source: string;
  readonly format: UblCiiExportFormat;
  /** The literal suffix the Odoo test asserts on attachment.name. */
  readonly suffix: string;
}

export const FILENAME_CASES: readonly FilenameCase[] = [
  {
    id: 'TestUBLAU.test_export_import_invoice',
    source: 'test_xml_ubl_au.py',
    format: 'ubl_a_nz',
    suffix: 'a_nz.xml',
  },
  {
    id: 'TestUBLBE.test_export_import_invoice',
    source: 'test_xml_ubl_be.py',
    format: 'ubl_bis3',
    suffix: 'ubl_bis3.xml',
  },
  {
    id: 'TestUBLDE.test_export_import_invoice',
    source: 'test_xml_ubl_de.py',
    format: 'zugferd',
    suffix: 'zugferd.xml',
  },
  {
    id: 'TestUBLDE.test_export_import_invoice_xrechnung',
    source: 'test_xml_ubl_de.py',
    format: 'xrechnung',
    suffix: 'xrechnung.xml',
  },
  {
    id: 'TestUBLNL.test_export_import_invoice',
    source: 'test_xml_ubl_nl.py',
    format: 'nlcius',
    suffix: 'nlcius.xml',
  },
  {
    id: 'TestUBLSG.test_export_import_invoice',
    source: 'test_xml_ubl_sg.py',
    format: 'ubl_sg',
    suffix: 'sg.xml',
  },
];
