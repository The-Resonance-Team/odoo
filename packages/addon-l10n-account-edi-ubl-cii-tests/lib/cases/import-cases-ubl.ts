// UBL and AttachedDocument import expectations of Odoo 20
// l10n_account_edi_ubl_cii_tests, transcribed from its test files.
//
// Expected values are the pure fields of Odoo's invoice_vals; ORM references
// (tax_ids, product ids, partner ids) are not transcribed.

import type { ImportCase } from './import-case';
import { bis3Lines, subtotals, usd } from './import-case';

const bis3OutInvoice: ImportCase = {
  id: 'TestUBLBE.test_import_invoice_xml[bis3_out_invoice]',
  source: 'test_xml_ubl_be.py test_import_invoice_xml',
  fixture: 'from_odoo/bis3_out_invoice.xml',
  moveType: 'in_invoice',
  builder: 'account.edi.xml.ubl_bis3',
  expected: usd(3164.22, 482.22, bis3Lines),
};

export const UBL_IMPORT_CASES: readonly ImportCase[] = [
  // test_xml_ubl_be.py
  bis3OutInvoice,
  {
    ...bis3OutInvoice,
    id: 'TestUBLBE.test_import_invoice_xml[bis3_out_invoice_no_prices]',
    fixture: 'from_odoo/bis3_out_invoice_no_prices.xml',
  },
  {
    id: 'TestUBLBE.test_import_invoice_xml_open_peppol_examples[bis3_allowance]',
    source: 'test_xml_ubl_be.py test_import_invoice_xml_open_peppol_examples',
    fixture: 'from_peppol-bis-invoice-3_doc/bis3_allowance.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: {
      amountTotal: 7125,
      amountTax: 1225,
      invoiceLines: subtotals([200, -200, 4000, 1000, 900]),
    },
  },
  {
    id: 'TestUBLBE.test_import_invoice_xml_open_peppol_examples[bis3_credit_note]',
    source: 'test_xml_ubl_be.py test_import_invoice_xml_open_peppol_examples',
    fixture: 'from_peppol-bis-invoice-3_doc/bis3_credit_note.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.ubl_bis3',
    expected: {
      amountTotal: 1656.25,
      amountTax: 331.25,
      invoiceLines: subtotals([25, 2800, -1500]),
    },
  },
  {
    id: 'TestUBLBE.test_import_invoice_xml_open_peppol_examples[bis3_invoice_negative_amounts]',
    source: 'test_xml_ubl_be.py test_import_invoice_xml_open_peppol_examples',
    fixture: 'from_peppol-bis-invoice-3_doc/bis3_invoice_negative_amounts.xml',
    moveType: 'in_refund',
    builder: 'account.edi.xml.ubl_bis3',
    expected: {
      amountTotal: 1656.25,
      amountTax: 331.25,
      invoiceLines: subtotals([25, 2800, -1500]),
    },
  },
  {
    id: 'TestUBLBE.test_import_invoice_xml_open_peppol_examples[bis3_invoice_ignore_lineextensionamount]',
    source: 'test_xml_ubl_be.py test_import_invoice_xml_open_peppol_examples',
    fixture: 'from_peppol-bis-invoice-3_doc/bis3_invoice_ignore_lineextensionamount.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: { amountTotal: 1000, amountTax: 0, invoiceLines: subtotals([1000]) },
  },
  {
    id: 'TestUBLBE.test_import_invoice_xml_open_peppol_examples[bis3_tax_exempt_gbp]',
    source: 'test_xml_ubl_be.py test_import_invoice_xml_open_peppol_examples',
    fixture: 'from_peppol-bis-invoice-3_doc/bis3_tax_exempt_gbp.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: {
      currencyName: 'GBP',
      amountTotal: 1200,
      amountTax: 0,
      invoiceLines: subtotals([1200.0]),
    },
  },
  {
    id: 'TestUBLBE.test_import_existing_invoice_flip_move_type',
    source: 'test_xml_ubl_be.py test_import_existing_invoice_flip_move_type',
    fixture: 'from_odoo/bis3_out_refund.xml',
    moveType: 'out_refund',
    builder: 'account.edi.xml.ubl_bis3',
    expected: { amountTotal: 3164.22 },
  },
  {
    id: 'TestUBLBE.test_import_fixed_taxes[bis3_ecotaxes_case1]',
    source: 'test_xml_ubl_be.py test_import_fixed_taxes',
    fixture: 'from_odoo/bis3_ecotaxes_case1.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(121, 22, [{ price_unit: 99, discount: 0, price_subtotal: 99 }]),
  },
  {
    id: 'TestUBLBE.test_import_fixed_taxes[bis3_ecotaxes_case2]',
    source: 'test_xml_ubl_be.py test_import_fixed_taxes',
    fixture: 'from_odoo/bis3_ecotaxes_case2.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(121, 23, [{ price_unit: 98, discount: 0, price_subtotal: 98 }]),
  },
  {
    id: 'TestUBLBE.test_import_fixed_taxes[bis3_ecotaxes_case3]',
    source: 'test_xml_ubl_be.py test_import_fixed_taxes',
    fixture: 'from_odoo/bis3_ecotaxes_case3.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(121, 22, [{ price_unit: 99, discount: 0, price_subtotal: 99 }]),
  },
  {
    id: 'TestUBLBE.test_import_fixed_taxes[bis3_ecotaxes_case4]',
    source: 'test_xml_ubl_be.py test_import_fixed_taxes',
    fixture: 'from_odoo/bis3_ecotaxes_case4.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(218.04, 39.84, [
      { price_unit: 99, quantity: 2, discount: 9.999999999999986, price_subtotal: 178.2 },
    ]),
  },
  {
    id: 'TestUBLBE.test_import_payment_terms',
    source: 'test_xml_ubl_be.py test_import_payment_terms',
    fixture: 'from_odoo/bis3_pay_term.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(
      3105.68,
      505.68,
      [52, -4, -48, 200, 2400].map((priceUnit) => ({
        price_unit: priceUnit,
        price_subtotal: priceUnit,
        discount: 0,
      })),
    ),
  },
  {
    id: 'TestUBLBE.test_import_quantity_and_or_unit_price_zero',
    source: 'test_xml_ubl_be.py test_import_quantity_and_or_unit_price_zero',
    fixture: 'from_odoo/bis3_out_invoice_quantity_and_or_unit_price_zero.xml',
    moveType: 'out_invoice',
    builder: 'account.edi.xml.ubl_bis3',
    expected: usd(3630.0, 630.0, [
      { price_unit: 1000, quantity: 1, discount: 0, price_subtotal: 1000 },
      { price_unit: 100, quantity: 10, discount: 0, price_subtotal: 1000 },
      { price_unit: 10, quantity: 100, discount: 0, price_subtotal: 1000 },
    ]),
  },
  // test_xml_ubl_de.py
  {
    id: 'TestUBLDE.test_import_invoice_xml',
    source: 'test_xml_ubl_de.py test_import_invoice_xml',
    fixture: 'from_odoo/xrechnung_ubl_out_invoice.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_de',
    expected: usd(3083.58, 401.58, bis3Lines),
  },
  // test_xml_ubl_nl.py
  {
    id: 'TestUBLNL.test_import_invoice_xml',
    source: 'test_xml_ubl_nl.py test_import_invoice_xml',
    fixture: 'from_odoo/nlcius_out_invoice.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_nl',
    expected: usd(3083.58, 401.58, bis3Lines),
  },
  // test_xml_ubl_au.py
  {
    id: 'TestUBLAU.test_import_invoice_xml',
    source: 'test_xml_ubl_au.py test_import_invoice_xml',
    fixture: 'from_odoo/a_nz_out_invoice.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl_a_nz',
    expected: usd(2950.2, 268.2, bis3Lines),
  },
  // test_xml_ubl_attacheddocument.py
  {
    id: 'TestUBLAttachedDocument.test_import_attached_document_invoice_xml[b64]',
    source: 'test_xml_ubl_attacheddocument.py test_import_attached_document_invoice_xml',
    fixture: 'from_odoo/a_nz_out_invoice_attacheddocument_b64.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl.attached_document',
    embeddedBuilder: 'account.edi.xml.ubl_a_nz',
    expected: usd(2950.2, 268.2, bis3Lines),
  },
  {
    id: 'TestUBLAttachedDocument.test_import_attached_document_invoice_xml[description]',
    source: 'test_xml_ubl_attacheddocument.py test_import_attached_document_invoice_xml',
    fixture: 'from_odoo/a_nz_out_invoice_attacheddocument_description.xml',
    moveType: 'in_invoice',
    builder: 'account.edi.xml.ubl.attached_document',
    embeddedBuilder: 'account.edi.xml.ubl_a_nz',
    expected: usd(2950.2, 268.2, bis3Lines),
  },
];
