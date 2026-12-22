import { describe, expect, test } from 'bun:test';

import {
  documentTitle,
  formatDdMmYyyy,
  invoiceInformationRows,
  PREVIEW_DOCUMENT_TITLE,
  PREVIEW_REFERENCE,
  previewInformationRows,
} from '../index';

describe('formatDdMmYyyy', () => {
  test('formats the QWeb dd.MM.yyyy pattern', () => {
    expect(formatDdMmYyyy('2026-12-22')).toBe('22.12.2026');
    expect(formatDdMmYyyy('2026-01-05')).toBe('05.01.2026');
  });
});

describe('documentTitle', () => {
  test('customer invoices depend on the state (din5008_report.xml:274-278)', () => {
    expect(documentTitle({ moveType: 'out_invoice', state: 'posted' })).toBe('Invoice');
    expect(documentTitle({ moveType: 'out_invoice', state: 'draft' })).toBe('Draft Invoice');
    expect(documentTitle({ moveType: 'out_invoice', state: 'cancel' })).toBe('Cancelled Invoice');
    expect(documentTitle({ moveType: 'out_invoice', state: null })).toBe('');
  });

  test('other move types have a fixed title', () => {
    expect(documentTitle({ moveType: 'out_refund' })).toBe('Credit Note');
    expect(documentTitle({ moveType: 'in_refund' })).toBe('Vendor Credit Note');
    expect(documentTitle({ moveType: 'in_refund', isSelfBilling: true })).toBe(
      'Self Billing Credit Note',
    );
    expect(documentTitle({ moveType: 'in_invoice' })).toBe('Vendor Bill');
    expect(documentTitle({ moveType: 'in_invoice', isSelfBilling: true })).toBe('Self Billing');
    expect(documentTitle({ moveType: 'entry' })).toBe('');
  });

  test('the preview fallback title is Invoice', () => {
    expect(PREVIEW_DOCUMENT_TITLE).toBe('Invoice');
  });
});

describe('invoiceInformationRows', () => {
  test('every set field becomes a row in QWeb order (din5008_report.xml:201-243)', () => {
    expect(
      invoiceInformationRows({
        name: 'INV/2026/0001',
        invoiceDate: '2026-12-22',
        invoiceDateDue: '2026-12-07',
        deliveryDate: '2026-12-20',
        incotermCode: 'FCA',
        incotermLocation: 'Berlin',
        invoiceOrigin: 'SO/2026/1',
        ref: 'Customer ref',
        hasPartner: true,
        commercialPartnerIsInvoicePartner: true,
        commercialPartnerVat: 'DE123',
        partnerIdentifierLine: 'USt-IdNr.: DE123',
      }),
    ).toEqual([
      { kind: 'field', label: 'Invoice No.', value: 'INV/2026/0001' },
      { kind: 'field', label: 'Invoice Date', value: '22.12.2026' },
      { kind: 'field', label: 'Invoice Due Date', value: '07.12.2026' },
      { kind: 'field', label: 'Delivery Date', value: '20.12.2026' },
      { kind: 'field', label: 'Incoterm', value: 'FCA - Berlin' },
      { kind: 'field', label: 'Source', value: 'SO/2026/1' },
      { kind: 'field', label: 'Reference', value: 'Customer ref' },
      { kind: 'spacer' },
      { kind: 'identifier', value: 'USt-IdNr.: DE123' },
    ]);
  });

  test('the incoterm row needs the incoterm and appends the location only when set', () => {
    expect(invoiceInformationRows({ hasPartner: false, incotermCode: 'FCA' })).toEqual([
      { kind: 'field', label: 'Incoterm', value: 'FCA' },
    ]);
    expect(
      invoiceInformationRows({ hasPartner: false, incotermCode: null, incotermLocation: 'Berlin' }),
    ).toEqual([]);
  });

  test('unset fields render no row', () => {
    expect(invoiceInformationRows({ hasPartner: false })).toEqual([]);
    expect(
      invoiceInformationRows({
        name: '',
        invoiceDate: null,
        invoiceDateDue: null,
        deliveryDate: null,
        invoiceOrigin: '',
        ref: null,
        hasPartner: false,
      }),
    ).toEqual([]);
  });

  test('the partner spacer is unconditional, the identifier needs the same partner with a VAT', () => {
    expect(invoiceInformationRows({ hasPartner: true })).toEqual([{ kind: 'spacer' }]);
    expect(
      invoiceInformationRows({
        hasPartner: true,
        commercialPartnerIsInvoicePartner: true,
        commercialPartnerVat: null,
      }),
    ).toEqual([{ kind: 'spacer' }]);
    expect(
      invoiceInformationRows({
        hasPartner: true,
        commercialPartnerIsInvoicePartner: false,
        commercialPartnerVat: 'DE123',
        partnerIdentifierLine: 'USt-IdNr.: DE123',
      }),
    ).toEqual([{ kind: 'spacer' }]);
  });

  test('the identifier row renders even when the account ident line is empty', () => {
    expect(
      invoiceInformationRows({
        hasPartner: true,
        commercialPartnerIsInvoicePartner: true,
        commercialPartnerVat: 'DE123',
      }),
    ).toEqual([{ kind: 'spacer' }, { kind: 'identifier', value: '' }]);
  });
});

describe('previewInformationRows', () => {
  test('the wizard sample block (din5008_base_document_layout.xml:8-27)', () => {
    expect(
      previewInformationRows({
        invoiceDate: '2026-12-22',
        dueDate: '2026-12-07',
        deliveryDate: '2026-12-07',
      }),
    ).toEqual([
      { label: 'Invoice No.:', value: 'INV/2026/12345' },
      { label: 'Invoice Date:', value: '22.12.2026' },
      { label: 'Due Date:', value: '07.12.2026' },
      { label: 'Delivery Date:', value: '07.12.2026' },
      { label: 'Reference:', value: 'SO/2021/45678' },
    ]);
    expect(PREVIEW_REFERENCE).toBe('SO/2021/45678');
  });
});
