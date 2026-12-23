// CII (Factur-X) import expectations of Odoo 20
// l10n_account_edi_ubl_cii_tests, transcribed from its test files.
//
// Expected values are the pure fields of Odoo's invoice_vals; ORM references
// (tax_ids, product ids, partner ids) are not transcribed.

import type { ImportCase } from './import-case';
import { subtotals, usd } from './import-case';

export const CII_IMPORT_CASES: readonly ImportCase[] = [
  // test_xml_cii_fr.py
  {
    id: 'TestCIIFR.test_import_tax_included',
    source: 'test_xml_cii_fr.py test_import_tax_included',
    fixture: 'from_odoo/facturx_out_invoice_tax_incl.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.cii',
    expected: usd(574.004, 27.334, [
      { price_unit: 95.24, price_subtotal: 95.24, quantity: 1, discount: 0 },
      { price_unit: 100, price_subtotal: 100, quantity: 1, discount: 0 },
      {
        price_unit: 171.43 + 19.05,
        price_subtotal: 171.43,
        quantity: 1,
        discount: 10.001049979000426,
      },
      { price_unit: 200, price_subtotal: 180, quantity: 1, discount: 10.0 },
    ]),
  },
  {
    id: 'TestCIIFR.test_import_fnfe_examples[facturx_credit_note_type380]',
    source: 'test_xml_cii_fr.py test_import_fnfe_examples',
    fixture: 'from_factur-x_doc/facturx_credit_note_type380.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.cii',
    expected: { amountTotal: 233.47, amountTax: 14.99, invoiceLines: subtotals([20.48, 198.0]) },
  },
  {
    id: 'TestCIIFR.test_import_fnfe_examples[facturx_credit_note_type381]',
    source: 'test_xml_cii_fr.py test_import_fnfe_examples',
    fixture: 'from_factur-x_doc/facturx_credit_note_type381.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.cii',
    expected: { amountTotal: 233.47, amountTax: 14.99, invoiceLines: subtotals([20.48, 198.0]) },
  },
  {
    id: 'TestCIIFR.test_import_fnfe_examples[facturx_invoice_basis_quantity]',
    source: 'test_xml_cii_fr.py test_import_fnfe_examples',
    fixture: 'from_factur-x_doc/facturx_invoice_basis_quantity.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.cii',
    expected: { amountTotal: 108, amountTax: 8 },
  },
  {
    id: 'TestCIIFR.test_import_fnfe_examples[facturx_invoice_negative_amounts]',
    source: 'test_xml_cii_fr.py test_import_fnfe_examples',
    fixture: 'from_factur-x_doc/facturx_invoice_negative_amounts.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.cii',
    expected: {
      amountTotal: 100,
      amountTax: 0,
      invoiceLines: subtotals([10.0, -5.0, 60.0, 30.0, 5.0]),
    },
  },
  {
    id: 'TestCIIFR.test_import_fixed_taxes[facturx_ecotaxes_case1]',
    source: 'test_xml_cii_fr.py test_import_fixed_taxes',
    fixture: 'from_odoo/facturx_ecotaxes_case1.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.cii',
    expected: usd(121, 22, [{ label: 'product_a', quantity: 1, price_unit: 99, discount: 0 }]),
  },
  {
    id: 'TestCIIFR.test_import_fixed_taxes[facturx_ecotaxes_case3]',
    source: 'test_xml_cii_fr.py test_import_fixed_taxes',
    fixture: 'from_odoo/facturx_ecotaxes_case3.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.cii',
    expected: usd(121, 22, [{ label: 'product_a', quantity: 1, price_unit: 99, discount: 0 }]),
  },
  {
    id: 'TestCIIFR.test_import_fixed_taxes[facturx_ecotaxes_case2]',
    source: 'test_xml_cii_fr.py test_import_fixed_taxes',
    fixture: 'from_odoo/facturx_ecotaxes_case2.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.cii',
    expected: usd(121, 23, [{ label: 'product_a', quantity: 1, price_unit: 98, discount: 0 }]),
  },
  // test_xml_cii_us.py
  {
    id: 'TestCIIUS.test_import_facturx_us_company',
    source: 'test_xml_cii_us.py test_import_facturx_us_company',
    fixture: 'from_factur-x_doc/facturx_invoice_negative_amounts.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.cii',
    expected: {
      amountTotal: 100,
      amountTax: 0,
      invoiceLines: subtotals([10.0, -5.0, 60.0, 30.0, 5.0]),
    },
  },
];
