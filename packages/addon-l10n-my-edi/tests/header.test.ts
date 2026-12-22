import { describe, expect, test } from 'bun:test';

import {
  additionalDocumentReferences,
  deliveryPartyAdded,
  headerDocumentId,
  issueTimestamp,
  paymentTermsNote,
  selectDocumentParties,
  type PartyRef,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// (Odoo 20 @ 67611077d3ee): _add_myinvois_document_config_vals :86-155,
// header nodes :351-408, delivery :420-423 and payment terms :425-430.

const company: PartyRef = { id: 1, name: 'Company' };
const generalPublic: PartyRef = { id: 2, name: 'General Public' };
const customer: PartyRef = { id: 3, name: 'Customer' };
const shipping: PartyRef = { id: 4, name: 'Shipping' };

describe('issue timestamp (account_edi_xml_ubl_my.py:370-376)', () => {
  test('the issue date and time are UTC with a literal Z', () => {
    expect(issueTimestamp(new Date('2024-07-15T10:00:00Z'))).toEqual({
      issueDate: '2024-07-15',
      issueTime: '10:00:00Z',
    });
    expect(issueTimestamp(new Date('2024-01-02T03:04:05Z'))).toEqual({
      issueDate: '2024-01-02',
      issueTime: '03:04:05Z',
    });
  });
});

describe('party selection (account_edi_xml_ubl_my.py:86-155)', () => {
  test('a regular invoice uses its customer, shipping partner and payment term', () => {
    expect(
      selectDocumentParties({
        isConsolidatedOrRefund: false,
        documentTypeCode: '01',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoice: { customer, partnerShipping: shipping, paymentTerm: { id: 7 } },
        invoiceRefs: ['INV/1'],
      }),
    ).toEqual({
      supplier: company,
      customer,
      partnerShipping: shipping,
      paymentTerm: { id: 7 },
      documentRef: null,
    });
  });

  test('the shipping partner defaults to the customer', () => {
    expect(
      selectDocumentParties({
        isConsolidatedOrRefund: false,
        documentTypeCode: '01',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoice: { customer },
        invoiceRefs: [],
      }).partnerShipping,
    ).toEqual(customer);
  });

  test('a consolidated document bills the General Public without shipping or payment term', () => {
    expect(
      selectDocumentParties({
        isConsolidatedOrRefund: true,
        documentTypeCode: '01',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoiceRefs: [],
      }),
    ).toEqual({
      supplier: company,
      customer: generalPublic,
      partnerShipping: null,
      paymentTerm: null,
      documentRef: null,
    });
  });

  test('self-billed documents swap supplier and customer and carry the refs', () => {
    expect(
      selectDocumentParties({
        isConsolidatedOrRefund: false,
        documentTypeCode: '11',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoice: { customer, partnerShipping: shipping, paymentTerm: { id: 7 } },
        invoiceRefs: ['BILL/1', null, 'BILL/2'],
      }),
    ).toEqual({
      supplier: customer,
      customer: company,
      partnerShipping: company,
      paymentTerm: { id: 7 },
      documentRef: 'BILL/1,BILL/2',
    });
  });

  test('self-billed without references has no document ref', () => {
    expect(
      selectDocumentParties({
        isConsolidatedOrRefund: false,
        documentTypeCode: '11',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoice: { customer },
        invoiceRefs: [],
      }).documentRef,
    ).toBeNull();
  });

  test('a non-consolidated document needs an invoice', () => {
    expect(() =>
      selectDocumentParties({
        isConsolidatedOrRefund: false,
        documentTypeCode: '01',
        companyPartner: company,
        generalPublicPartner: generalPublic,
        invoiceRefs: [],
      }),
    ).toThrow('A non-consolidated document needs at least one invoice.');
  });
});

describe('header id (account_edi_xml_ubl_my.py:380, 406-408)', () => {
  test('the document name, or the supplier ref for self-billed documents', () => {
    expect(
      headerDocumentId({ documentName: 'INV/1', documentTypeCode: '01', isConsolidated: false }),
    ).toBe('INV/1');
    expect(
      headerDocumentId({
        documentName: 'INV/1',
        documentTypeCode: '11',
        documentRef: 'BILL/1',
        isConsolidated: false,
      }),
    ).toBe('BILL/1');
    expect(
      headerDocumentId({
        documentName: 'CINV/1',
        documentTypeCode: '11',
        documentRef: 'BILL/1',
        isConsolidated: true,
      }),
    ).toBe('CINV/1');
  });
});

describe('additional document references (account_edi_xml_ubl_my.py:398-405)', () => {
  test('self-billed customs form, incoterm and regular customs form', () => {
    expect(
      additionalDocumentReferences({
        documentTypeCode: '11',
        customFormReference: 'E123',
        incotermCode: 'CFR',
      }),
    ).toEqual([{ id: 'E123', documentType: 'CustomsImportForm' }, { id: 'CFR' }]);
    expect(
      additionalDocumentReferences({
        documentTypeCode: '01',
        customFormReference: 'E123',
        incotermCode: 'CFR',
      }),
    ).toEqual([{ id: 'CFR' }, { id: 'E123', documentType: 'K2' }]);
    expect(additionalDocumentReferences({ documentTypeCode: '01' })).toEqual([]);
  });
});

describe('delivery and payment terms (account_edi_xml_ubl_my.py:420-430)', () => {
  test('delivery is only added for non-consolidated invoices', () => {
    expect(deliveryPartyAdded(false)).toBe(true);
    expect(deliveryPartyAdded(true)).toBe(false);
  });

  test('a payment term note is only kept when present', () => {
    expect(paymentTermsNote({ note: '<p>30 days</p>' })).toEqual({ note: '<p>30 days</p>' });
    expect(paymentTermsNote(null)).toBeNull();
  });
});
