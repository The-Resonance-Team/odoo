import { describe, expect, test } from 'bun:test';

import {
  canExportAeSelfbilling,
  getAeBillingReferenceNodes,
  getAeBuyerCustomerPartyNode,
  getAeDocumentTypeCode,
  getAeEndpointIdNode,
  getAeOrderReferenceNode,
  getAeProfileExecutionId,
  getAeSellerSupplierPartyNode,
  pintAeCreditNoteTypeCodeNode,
  pintAeCustomizationId,
  pintAeCustomizationIdNode,
  pintAeInvoiceTypeCodeNode,
} from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// (Odoo 20 @ 67611077d3ee). Values are the expected document's when listed.

describe('customization id (account_edi_xml_pint_ae.py:46-58)', () => {
  test('billing and self-billing ids', () => {
    expect(pintAeCustomizationId()).toBe('urn:peppol:pint:billing-1@ae-1');
    expect(pintAeCustomizationId('billing')).toBe('urn:peppol:pint:billing-1@ae-1');
    expect(pintAeCustomizationId('selfbilling')).toBe('urn:peppol:pint:selfbilling-1@ae-1');
    expect(pintAeCustomizationId('other')).toBeNull();
  });

  test('self-billing export is supported', () => {
    expect(canExportAeSelfbilling()).toBe(true);
  });

  test('the customization node keeps the other document keys', () => {
    expect(
      pintAeCustomizationIdNode(
        { 'cbc:CustomizationID': { _text: 'base' }, 'cbc:ID': { _text: 'INV/1' } },
        true,
      ),
    ).toEqual({
      'cbc:CustomizationID': { _text: 'urn:peppol:pint:selfbilling-1@ae-1' },
      'cbc:ID': { _text: 'INV/1' },
    });
  });
});

describe('profile execution id (account_edi_xml_pint_ae.py:380-387)', () => {
  test('no flags is 00000000', () => {
    expect(getAeProfileExecutionId(false)).toBe('00000000');
    expect(getAeProfileExecutionId(null)).toBe('00000000');
  });

  test('flags are exported as-is', () => {
    expect(getAeProfileExecutionId('10000001')).toBe('10000001');
    expect(getAeProfileExecutionId('00000000')).toBe('00000000');
  });
});

describe('invoice type code (account_edi_xml_pint_ae.py:60-73)', () => {
  const base = { 'cbc:InvoiceTypeCode': { _text: 380, listID: 'UNCL1001' } };

  test('the parent code is kept', () => {
    expect(pintAeInvoiceTypeCodeNode(base, { isSelfInvoice: false, isInvoice: true })).toEqual(
      base,
    );
  });

  test('a self-billed invoice is 389', () => {
    // self_billing_invoice.xml: <cbc:InvoiceTypeCode>389</cbc:InvoiceTypeCode>.
    expect(
      pintAeInvoiceTypeCodeNode(base, { isSelfInvoice: true, isInvoice: false })[
        'cbc:InvoiceTypeCode'
      ],
    ).toEqual({ _text: 389, listID: 'UNCL1001' });
  });

  test('a commercial invoice is 480', () => {
    expect(
      pintAeInvoiceTypeCodeNode(base, {
        isSelfInvoice: false,
        isInvoice: true,
        invoiceType: 'commercial',
      })['cbc:InvoiceTypeCode'],
    ).toEqual({ _text: 480, listID: 'UNCL1001' });
  });

  test('a self-billed document is not overridden as commercial', () => {
    expect(
      pintAeInvoiceTypeCodeNode(base, {
        isSelfInvoice: true,
        isInvoice: false,
        invoiceType: 'commercial',
      })['cbc:InvoiceTypeCode'],
    ).toEqual({ _text: 389, listID: 'UNCL1001' });
  });
});

describe('credit note type code (account_edi_xml_pint_ae.py:87-100)', () => {
  const base = { 'cbc:CreditNoteTypeCode': { _text: 381 } };

  test('the parent code is kept', () => {
    expect(
      pintAeCreditNoteTypeCodeNode(base, { isSelfCreditNote: false, isCreditNoteDocument: true }),
    ).toEqual(base);
  });

  test('a self-billed credit note is 261', () => {
    expect(
      pintAeCreditNoteTypeCodeNode(base, {
        isSelfCreditNote: true,
        isCreditNoteDocument: true,
      }),
    ).toEqual({ 'cbc:CreditNoteTypeCode': { _text: 261 } });
  });

  test('a commercial credit note is 81', () => {
    expect(
      pintAeCreditNoteTypeCodeNode(base, {
        isSelfCreditNote: false,
        isCreditNoteDocument: true,
        invoiceType: 'commercial',
      }),
    ).toEqual({ 'cbc:CreditNoteTypeCode': { _text: 81 } });
  });

  test('a self-billed commercial credit note is 81, as Odoo checks both kinds', () => {
    expect(
      pintAeCreditNoteTypeCodeNode(base, {
        isSelfCreditNote: true,
        isCreditNoteDocument: true,
        invoiceType: 'commercial',
      }),
    ).toEqual({ 'cbc:CreditNoteTypeCode': { _text: 81 } });
  });
});

describe('document type code (account_edi_xml_pint_ae.py:75-85)', () => {
  const cases = [
    ['out_invoice', null, { _text: 380 }],
    ['out_invoice', 'commercial', { _text: 480 }],
    ['out_refund', null, { _text: 381 }],
    ['out_refund', 'commercial', { _text: 81 }],
    ['in_invoice', null, { _text: 389 }],
    ['in_refund', null, { _text: 261 }],
    ['entry', null, null],
    [null, null, null],
  ] as const;
  for (const [moveType, invoiceType, expected] of cases) {
    test(`${String(moveType)} / ${String(invoiceType)} is ${JSON.stringify(expected)}`, () => {
      expect(getAeDocumentTypeCode({ moveType, invoiceType })).toEqual(expected);
    });
  }
});

describe('party blocks (account_edi_xml_pint_ae.py:406-433)', () => {
  test('a beneficiary gets its own BuyerCustomerParty', () => {
    // free_trade_zone.xml:81-85.
    expect(getAeBuyerCustomerPartyNode('189098765401003')).toEqual({
      'cac:Party': {
        'cac:PartyIdentification': { 'cbc:ID': { _text: '189098765401003' } },
      },
    });
    expect(getAeBuyerCustomerPartyNode(null)).toBeUndefined();
  });

  test('a principal gets its own SellerSupplierParty', () => {
    // disclosed_agent_billing.xml.
    expect(getAeSellerSupplierPartyNode('155667745601003')).toEqual({
      'cac:Party': {
        'cac:PartyIdentification': { 'cbc:ID': { _text: '155667745601003' } },
      },
    });
    expect(getAeSellerSupplierPartyNode('')).toBeUndefined();
  });

  test('the endpoint override uses scheme 0235', () => {
    // exports.xml: the buyer is not on Peppol, so 9900000099.
    expect(getAeEndpointIdNode({ 'cac:PartyName': {} }, '9900000099')).toEqual({
      'cac:PartyName': {},
      'cbc:EndpointID': { _text: '9900000099', schemeID: '0235' },
    });
    expect(getAeEndpointIdNode({ 'cbc:EndpointID': { _text: 'own' } }, null)).toEqual({
      'cbc:EndpointID': { _text: 'own' },
    });
  });
});

describe('order reference (account_edi_xml_pint_ae.py:200-211)', () => {
  const documentNode = { 'cac:OrderReference': { 'cbc:ID': { _text: 'INV/2025/00001' } } };

  test('dropped on a billing document without a customer reference', () => {
    expect(
      getAeOrderReferenceNode(documentNode, { isBillingDocument: true, customerReference: null }),
    ).toEqual({ 'cac:OrderReference': null });
    expect(
      getAeOrderReferenceNode(documentNode, { isBillingDocument: true, customerReference: '' }),
    ).toEqual({ 'cac:OrderReference': null });
  });

  test('kept with a customer reference', () => {
    expect(
      getAeOrderReferenceNode(documentNode, {
        isBillingDocument: true,
        customerReference: 'PO/1',
      }),
    ).toEqual(documentNode);
  });

  test('left alone on another document', () => {
    expect(getAeOrderReferenceNode(documentNode, { isBillingDocument: false })).toEqual(
      documentNode,
    );
  });
});

describe('billing reference (account_edi_xml_pint_ae.py:213-236)', () => {
  const reference = { 'cac:InvoiceDocumentReference': { 'cbc:ID': { _text: 'INV/1' } } };

  test('another document keeps the parent references', () => {
    expect(getAeBillingReferenceNodes([reference], { isCreditNoteDocument: false })).toEqual([
      reference,
    ]);
  });

  test('a Volume Discount credit note drops every reference', () => {
    expect(
      getAeBillingReferenceNodes([reference], {
        isCreditNoteDocument: true,
        creditNoteReason: 'VD',
        reversedEntryName: 'INV/2',
      }),
    ).toEqual([]);
  });

  test('an existing reference is kept', () => {
    expect(
      getAeBillingReferenceNodes([reference], {
        isCreditNoteDocument: true,
        creditNoteReason: 'DL8.61.1.A',
        reversedEntryName: 'INV/2',
      }),
    ).toEqual([reference]);
  });

  test('the named reversed entry is the fallback', () => {
    expect(
      getAeBillingReferenceNodes([], {
        isCreditNoteDocument: true,
        creditNoteReason: 'DL8.61.1.A',
        reversedEntryName: 'INV/2',
      }),
    ).toEqual([{ 'cac:InvoiceDocumentReference': { 'cbc:ID': { _text: 'INV/2' } } }]);
  });

  test('an unset or unnamed reversed entry adds nothing', () => {
    expect(
      getAeBillingReferenceNodes([], {
        isCreditNoteDocument: true,
        creditNoteReason: 'DL8.61.1.A',
        reversedEntryName: '/',
      }),
    ).toEqual([]);
    expect(
      getAeBillingReferenceNodes([], {
        isCreditNoteDocument: true,
        creditNoteReason: 'DL8.61.1.A',
      }),
    ).toEqual([]);
  });
});
