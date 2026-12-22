import { describe, expect, test } from 'bun:test';

import {
  addInvoiceHeaderNodes,
  addInvoiceNodeGreekValues,
  addLineItemNodes,
  addPartyEndpointId,
  addPartyIdentification,
  exportInvoiceFilename,
  greekInvoiceNumber,
  UBL_GR_FORMAT_INFO,
  type UblNode,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_edi_xml_ubl_gr.py
// (Odoo 20); expected values transcribed from
// tests/test_files/from_odoo/grcius_out_invoice.xml and grcius_out_refund.xml.

describe('greekInvoiceNumber (account_edi_xml_ubl_gr.py:14-28)', () => {
  test('formats VAT|date|branch|type|series|serial (grcius_out_invoice.xml)', () => {
    expect(
      greekInvoiceNumber({
        companyVat: 'EL123456783',
        issueDate: '2025-01-01',
        branchNumber: 0,
        invType: '1.1',
        name: 'INV/2025/00001',
      }),
    ).toBe('123456783|01/01/2025|0|1.1|INV|00001');
  });

  test('the series is the first / part and the serial the last (grcius_out_refund.xml)', () => {
    expect(
      greekInvoiceNumber({
        companyVat: 'EL123456783',
        issueDate: '2025-01-01',
        branchNumber: 2,
        invType: '5.1',
        name: 'RINV/2025/00001',
      }),
    ).toBe('123456783|01/01/2025|2|5.1|RINV|00001');
  });

  test('a missing branch number is 0', () => {
    expect(
      greekInvoiceNumber({
        companyVat: null,
        issueDate: '2025-12-31',
        branchNumber: null,
        invType: null,
        name: 'A/1',
      }),
    ).toBe('|31/12/2025|0||A|1');
  });
});

describe('exportInvoiceFilename (account_edi_xml_ubl_gr.py:11-12)', () => {
  test('replaces / and adds the GR CIUS suffix', () => {
    expect(exportInvoiceFilename('INV/2025/00001')).toBe('INV_2025_00001_gr_peppol_cius.xml');
  });
});

describe('addInvoiceHeaderNodes (account_edi_xml_ubl_gr.py:30-44)', () => {
  test('sets cbc:ID and the buyer reference (grcius_out_invoice.xml)', () => {
    const node: UblNode = { 'cbc:UBLVersionID': { _text: '2.1' } };
    addInvoiceHeaderNodes(node, {
      companyVat: 'EL123456783',
      issueDate: '2025-01-01',
      branchNumber: 0,
      invType: '1.1',
      name: 'INV/2025/00001',
      contractingAuthorityName: 'Ministry of justice',
    });
    expect(node).toEqual({
      'cbc:UBLVersionID': { _text: '2.1' },
      'cbc:ID': { _text: '123456783|01/01/2025|0|1.1|INV|00001' },
      'cbc:BuyerReference': { _text: 'Ministry of justice' },
    });
  });

  test('no buyer reference without a contracting authority name', () => {
    const node: UblNode = {};
    addInvoiceHeaderNodes(node, {
      companyVat: 'EL123456783',
      issueDate: '2025-01-01',
      branchNumber: 0,
      invType: '1.1',
      name: 'INV/1',
      contractingAuthorityName: null,
    });
    expect(node['cbc:BuyerReference']).toBeUndefined();
  });
});

describe('addInvoiceNodeGreekValues (account_edi_xml_ubl_gr.py:46-79)', () => {
  test('appends the M.AR.K reference and sets project and contract (grcius_out_invoice.xml)', () => {
    const node: UblNode = {};
    addInvoiceNodeGreekValues(node, {
      documentType: 'invoice',
      mark: 400001958317039,
      budgetType: '1',
      projectReference: '13213422222',
      contractReference: '0121221212',
    });
    expect(node['cac:AdditionalDocumentReference']).toEqual([
      {
        'cbc:ID': { _text: '400001958317039' },
        'cbc:DocumentDescription': { _text: '##M.AR.K##' },
      },
    ]);
    expect(node['cac:ProjectReference']).toEqual({ 'cbc:ID': { _text: '1|13213422222' } });
    expect(node['cac:ContractDocumentReference']).toEqual({ 'cbc:ID': { _text: '0121221212' } });
    expect(node['cac:BillingReference']).toBeUndefined();
  });

  test('keeps an existing single reference as a list', () => {
    const node: UblNode = { 'cac:AdditionalDocumentReference': { 'cbc:ID': { _text: 'x' } } };
    addInvoiceNodeGreekValues(node, { documentType: 'invoice', mark: '1' });
    expect(node['cac:AdditionalDocumentReference']).toEqual([
      { 'cbc:ID': { _text: 'x' } },
      { 'cbc:ID': { _text: '1' }, 'cbc:DocumentDescription': { _text: '##M.AR.K##' } },
    ]);
  });

  test('a credit note references the original invoice (grcius_out_refund.xml)', () => {
    const node: UblNode = {};
    addInvoiceNodeGreekValues(node, {
      documentType: 'credit_note',
      mark: 400001958317040,
      reversedInvoiceNumber: '123456783|01/01/2025|0|1.1|INV|00001',
    });
    expect(node['cac:BillingReference']).toEqual({
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: '123456783|01/01/2025|0|1.1|INV|00001' },
      },
    });
    expect(node['cac:ProjectReference']).toBeUndefined();
    expect(node['cac:ContractDocumentReference']).toBeUndefined();
  });

  test('a credit note without a reversed entry references an empty id', () => {
    const node: UblNode = {};
    addInvoiceNodeGreekValues(node, { documentType: 'credit_note', mark: '1' });
    expect(node['cac:BillingReference']).toEqual({
      'cac:InvoiceDocumentReference': { 'cbc:ID': { _text: '' } },
    });
  });
});

describe('addPartyEndpointId (account_edi_xml_ubl_gr.py:81-86)', () => {
  test('compacts a 9933 endpoint (grcius_out_invoice.xml)', () => {
    const node: UblNode = { 'cbc:EndpointID': { _text: 'EL123456783', schemeID: '9933' } };
    addPartyEndpointId(node);
    expect(node['cbc:EndpointID']).toEqual({ _text: '123456783', schemeID: '9933' });
  });

  test('leaves other schemes untouched', () => {
    const node: UblNode = { 'cbc:EndpointID': { _text: 'EL123456783', schemeID: '0088' } };
    addPartyEndpointId(node);
    expect(node['cbc:EndpointID']).toEqual({ _text: 'EL123456783', schemeID: '0088' });
  });

  test('a missing endpoint is ignored', () => {
    expect(addPartyEndpointId({})).toEqual({});
  });
});

describe('addPartyIdentification (account_edi_xml_ubl_gr.py:88-101)', () => {
  test('adds the contracting authority code for the customer (grcius_out_invoice.xml)', () => {
    const node: UblNode = {};
    addPartyIdentification(node, {
      isCustomer: true,
      contractingAuthorityCode: '2048.8010430600.00061',
    });
    expect(node['cac:PartyIdentification']).toEqual([
      { 'cbc:ID': { _text: '2048.8010430600.00061' } },
    ]);
  });

  test('does nothing for a supplier or without a code', () => {
    const node: UblNode = {};
    addPartyIdentification(node, { isCustomer: false, contractingAuthorityCode: '1.2.3' });
    addPartyIdentification(node, { isCustomer: true, contractingAuthorityCode: null });
    expect(node).toEqual({});
  });
});

describe('addLineItemNodes (account_edi_xml_ubl_gr.py:103-120)', () => {
  test('adds the CPV commodity classification (grcius_out_invoice.xml)', () => {
    const node: UblNode = { 'cac:Item': { 'cbc:Name': { _text: 'x' } } };
    addLineItemNodes(node, '123123');
    expect(node['cac:Item']).toEqual({
      'cbc:Name': { _text: 'x' },
      'cac:CommodityClassification': [
        { 'cbc:ItemClassificationCode': { _text: '123123', listID: 'STI' } },
      ],
    });
  });

  test('creates the item node when missing', () => {
    const node: UblNode = {};
    addLineItemNodes(node, '243234');
    expect(node['cac:Item']).toEqual({
      'cac:CommodityClassification': [
        { 'cbc:ItemClassificationCode': { _text: '243234', listID: 'STI' } },
      ],
    });
  });

  test('no CPV code adds nothing', () => {
    const node: UblNode = {};
    addLineItemNodes(node, null);
    expect(node).toEqual({});
  });
});

describe('UBL_GR_FORMAT_INFO (res_partner.py:55-57)', () => {
  test('Greece is a Peppol country', () => {
    expect(UBL_GR_FORMAT_INFO).toEqual({ countries: ['GR'], onPeppol: true });
  });
});
