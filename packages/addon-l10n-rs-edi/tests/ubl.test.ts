import { describe, expect, test } from 'bun:test';

import {
  RS_CUSTOMIZATION_ID,
  applyRsLineUnitCode,
  getRsCustomizationId,
  rsInvoiceHeaderNodes,
  rsLineUnitCode,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/account_edi_xml_ubl_21_rs.py.
// Expected values are transcribed from the addon's tests/test_files XML.

describe('_get_customization_id (account_edi_xml_ubl_21_rs.py:10-11)', () => {
  test('is the eFaktura customization id of the exported XML', () => {
    expect(getRsCustomizationId()).toBe(
      'urn:cen.eu:en16931:2017#compliant#urn:mfin.gov.rs:srbdt:2022#conformant#urn:mfin.gov.rs:srbdtext:2022',
    );
    expect(RS_CUSTOMIZATION_ID).toBe(getRsCustomizationId());
  });
});

describe('_add_invoice_header_nodes (account_edi_xml_ubl_21_rs.py:13-34)', () => {
  test('an invoice always overwrites CustomizationID and adds its tax-date period', () => {
    expect(rsInvoiceHeaderNodes({ moveType: 'out_invoice', taxDateObligationsCode: '35' })).toEqual(
      {
        'cbc:CustomizationID': { _text: RS_CUSTOMIZATION_ID },
        'cac:InvoicePeriod': [null, { 'cbc:DescriptionCode': { _text: '35' } }],
      },
    );
  });

  test('a credit note uses DescriptionCode 0 and references the reversed entry', () => {
    const nodes = rsInvoiceHeaderNodes({
      moveType: 'out_refund',
      reversedEntry: { name: 'INV/2017/00001', invoiceDate: '2017-01-01' },
      taxDateObligationsCode: '35',
    });
    expect(nodes['cbc:CustomizationID']).toEqual({ _text: RS_CUSTOMIZATION_ID });
    expect(nodes['cac:BillingReference']).toEqual({
      'cbc:ID': { _text: 'INV/2017/00001' },
      'cbc:IssueDate': { _text: '2017-01-01' },
    });
    expect(nodes['cac:InvoicePeriod']).toEqual([null, { 'cbc:DescriptionCode': { _text: '0' } }]);
  });

  test('a credit note without a reversed entry has no BillingReference', () => {
    const nodes = rsInvoiceHeaderNodes({ moveType: 'out_refund', taxDateObligationsCode: '35' });
    expect(nodes['cac:BillingReference']).toBeUndefined();
    expect(nodes['cac:InvoicePeriod']).toEqual([null, { 'cbc:DescriptionCode': { _text: '0' } }]);
  });

  test('a reversed entry without an invoice date keeps a null IssueDate', () => {
    const nodes = rsInvoiceHeaderNodes({
      moveType: 'out_refund',
      reversedEntry: { name: 'RINV/1' },
    });
    expect(nodes['cac:BillingReference']?.['cbc:IssueDate']).toEqual({ _text: null });
  });

  test('an invoice without a tax-date code keeps a null DescriptionCode', () => {
    const nodes = rsInvoiceHeaderNodes({ moveType: 'out_invoice' });
    expect(nodes['cac:InvoicePeriod']).toEqual([null, { 'cbc:DescriptionCode': { _text: null } }]);
  });

  test('an existing InvoicePeriod becomes the first list entry', () => {
    const existing = { 'cbc:StartDate': { _text: '2025-01-01' } };
    const nodes = rsInvoiceHeaderNodes({
      moveType: 'out_invoice',
      taxDateObligationsCode: '35',
      existingInvoicePeriod: existing,
    });
    expect(nodes['cac:InvoicePeriod'][0]).toBe(existing);
  });
});

describe('_add_document_line_amount_nodes (account_edi_xml_ubl_21_rs.py:62-68)', () => {
  test('SEF uses H87 instead of C62', () => {
    expect(rsLineUnitCode('C62')).toBe('H87');
    expect(rsLineUnitCode('DZN')).toBe('DZN');
    expect(rsLineUnitCode(null)).toBeNull();
    expect(rsLineUnitCode(undefined)).toBeUndefined();
  });

  test('the invoice quantity node is rewritten and the input is kept', () => {
    const line = {
      'cbc:ID': { _text: 1 },
      'cbc:InvoicedQuantity': { _text: 1.0, unitCode: 'C62' },
    };
    const updated = applyRsLineUnitCode(line, 'cbc:InvoicedQuantity');
    expect(updated['cbc:InvoicedQuantity']).toEqual({ _text: 1.0, unitCode: 'H87' });
    expect(updated['cbc:ID']).toEqual({ _text: 1 });
    expect(line['cbc:InvoicedQuantity']).toEqual({ _text: 1.0, unitCode: 'C62' });
  });

  test('a non-C62 unit code is returned unchanged', () => {
    const line = { 'cbc:InvoicedQuantity': { _text: 1.0, unitCode: 'DZN' } };
    expect(applyRsLineUnitCode(line, 'cbc:InvoicedQuantity')).toBe(line);
  });

  test('the credit note quantity tag is the one rewritten', () => {
    const line = { 'cbc:CreditedQuantity': { _text: 1.0, unitCode: 'C62' } };
    expect(applyRsLineUnitCode(line, 'cbc:CreditedQuantity')['cbc:CreditedQuantity']).toEqual({
      _text: 1.0,
      unitCode: 'H87',
    });
  });

  test('a missing quantity node is an error, as the Odoo subscript would be', () => {
    expect(() => applyRsLineUnitCode({}, 'cbc:InvoicedQuantity')).toThrow(
      'missing UBL quantity node cbc:InvoicedQuantity',
    );
  });
});
