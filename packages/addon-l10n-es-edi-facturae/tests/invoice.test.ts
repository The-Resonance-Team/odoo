import { describe, expect, test } from 'bun:test';

import {
  buildSignatureIdentifiers,
  formatExchangeRate,
  getBatchAmounts,
  getCorrectiveData,
  getFacturaeFilename,
  getInvoiceIssueData,
  getInvoiceIssuerType,
  getInvoicingPeriod,
  getLanguageName,
  getLegalLiterals,
  getOperationDate,
  getSignerRole,
  getTaxPeriod,
  invoiceClass,
  invoiceDocumentType,
  refundMultiplier,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py and the
// expected documents under tests/data/ (Odoo 20 @ 67611077d3ee).

describe('getFacturaeFilename (account_move.py:183-185)', () => {
  test('every slash becomes an underscore', () => {
    expect(getFacturaeFilename('INV/2023/00001')).toBe('INV_2023_00001_facturae_signed.xml');
    expect(getFacturaeFilename('RINV/2023/00001')).toBe('RINV_2023_00001_facturae_signed.xml');
  });
});

describe('getTaxPeriod (account_move.py:187-195, fallback branch)', () => {
  test('the month of the invoice date, as expected_refund_document.xml', () => {
    expect(getTaxPeriod('2023-01-01')).toEqual({ start: '2023-01-01', end: '2023-01-31' });
  });

  test('any day of the month, including a leap February', () => {
    expect(getTaxPeriod('2024-02-10')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(getTaxPeriod('2023-12-31')).toEqual({ start: '2023-12-01', end: '2023-12-31' });
  });

  test('a non date is an error', () => {
    expect(() => getTaxPeriod('2023-13-01')).toThrow('Invalid invoice date: 2023-13-01');
    expect(() => getTaxPeriod('not a date')).toThrow('Invalid invoice date: not a date');
  });
});

describe('getCorrectiveData (account_move.py:230-263)', () => {
  test('a non-refund has no corrective data (Odoo returns {})', () => {
    expect(getCorrectiveData({ isRefund: false })).toBeNull();
  });

  test('from the linked invoice, as expected_refund_document.xml', () => {
    expect(
      getCorrectiveData({
        isRefund: true,
        refundedInvoice: { name: 'INV/2023/00001', date: '2023-01-01' },
        reasonCode: '10',
      }),
    ).toEqual({
      refundedInvoiceRecord: 'INV/2023/00001',
      ReasonCode: '10',
      Reason: 'Detalle Operación',
      TaxPeriod: { StartDate: '2023-01-01', EndDate: '2023-01-31' },
    });
  });

  test('a precomputed tax period wins over the month', () => {
    const data = getCorrectiveData({
      isRefund: true,
      refundedInvoice: {
        name: 'INV/1',
        date: '2022-11-15',
        taxPeriod: { start: '2022-10-01', end: '2022-12-31' },
      },
    });
    expect(data?.TaxPeriod).toEqual({ StartDate: '2022-10-01', EndDate: '2022-12-31' });
  });

  test('from the manual original, as test_refund_invoice_manual_original_from_scratch_can_be_sent', () => {
    expect(
      getCorrectiveData({
        isRefund: true,
        originalInvoiceCredited: 'INV/MANUAL/00042',
        reasonCode: '01',
        invoicingPeriodStart: '2022-12-01',
        invoicingPeriodEnd: '2022-12-31',
      }),
    ).toEqual({
      refundedInvoiceRecord: 'INV/MANUAL/00042',
      ReasonCode: '01',
      Reason: 'Número de la factura',
      TaxPeriod: { StartDate: '2022-12-01', EndDate: '2022-12-31' },
    });
  });

  test('the reason code defaults to 10', () => {
    const data = getCorrectiveData({
      isRefund: true,
      refundedInvoice: { name: 'INV/1', date: '2023-01-01' },
      reasonCode: null,
    });
    expect(data?.ReasonCode).toBe('10');
    expect(data?.Reason).toBe('Detalle Operación');
  });

  test('a manual original without a period is an error', () => {
    expect(() =>
      getCorrectiveData({ isRefund: true, originalInvoiceCredited: 'INV/MANUAL/1' }),
    ).toThrow('Please fill in the invoicing period (start and end date)');
  });

  test('a refund linked to nothing is an error', () => {
    expect(() => getCorrectiveData({ isRefund: true })).toThrow(
      'To generate a Facturae corrective document',
    );
  });
});

describe('document type and class', () => {
  test('simplified invoices are FA, as expected_simplified_document.xml', () => {
    expect(invoiceDocumentType('F2')).toBe('FA');
    expect(invoiceDocumentType('R5')).toBe('FA');
    expect(invoiceDocumentType('F1')).toBe('FC');
    expect(invoiceDocumentType(null)).toBe('FC');
  });

  test('a refund is OR, as expected_refund_document.xml, otherwise OO', () => {
    expect(invoiceClass(true)).toBe('OR');
    expect(invoiceClass(false)).toBe('OO');
  });
});

describe('getOperationDate (account_move.py:423-425)', () => {
  test('only a delivery date that differs from the invoice date', () => {
    expect(getOperationDate('2023-01-05', '2023-01-01')).toBe('2023-01-05');
    expect(getOperationDate('2023-01-01', '2023-01-01')).toBeNull();
    expect(getOperationDate(null, '2023-01-01')).toBeNull();
  });
});

describe('formatExchangeRate (account_move.py:445)', () => {
  test('four decimals with Python rounding', () => {
    expect(formatExchangeRate(1)).toBe('1.0000');
    expect(formatExchangeRate(1.23456)).toBe('1.2346');
    expect(formatExchangeRate(0.03125)).toBe('0.0312');
  });
});

describe('getLanguageName (account_move.py:446)', () => {
  test('the code before the first underscore, en_US by default', () => {
    expect(getLanguageName('en_US')).toBe('en');
    expect(getLanguageName('es_ES')).toBe('es');
    expect(getLanguageName(null)).toBe('en');
  });
});

describe('getLegalLiterals (account_move.py:434-435)', () => {
  test('tags are stripped and the text splits on ;', () => {
    expect(getLegalLiterals('<p>Terms and conditions.</p>')).toEqual(['Terms and conditions.']);
    expect(getLegalLiterals('<p>a;b</p>')).toEqual(['a', 'b']);
  });

  test('nothing left is null (Odoo False)', () => {
    expect(getLegalLiterals(null)).toBeNull();
    expect(getLegalLiterals('')).toBeNull();
    expect(getLegalLiterals('<p></p>')).toBeNull();
  });
});

describe('signer role and issuer type', () => {
  test('only out_invoice signs as supplier (account_move.py:565-567)', () => {
    expect(getSignerRole('out_invoice')).toBe('supplier');
    expect(getSignerRole('out_refund')).toBe('customer');
    expect(getSignerRole('in_invoice')).toBe('customer');
  });

  test('outgoing moves are EM (facturae_templates.xml:288)', () => {
    expect(getInvoiceIssuerType('out_invoice')).toBe('EM');
    expect(getInvoiceIssuerType('out_refund')).toBe('EM');
    expect(getInvoiceIssuerType('in_invoice')).toBe('RE');
  });
});

describe('getInvoicingPeriod (account_move.py:555-563)', () => {
  test('only a non-refund with both dates', () => {
    expect(getInvoicingPeriod(false, '2023-01-01', '2023-01-31')).toEqual({
      StartDate: '2023-01-01',
      EndDate: '2023-01-31',
    });
    expect(getInvoicingPeriod(true, '2023-01-01', '2023-01-31')).toBeNull();
    expect(getInvoicingPeriod(false, null, '2023-01-31')).toBeNull();
  });
});

describe('getInvoiceIssueData (account_move.py:442-452)', () => {
  test('the Spanish euro invoice of expected_ac_document.xml', () => {
    expect(
      getInvoiceIssueData({
        ref: null,
        invoiceDate: '2023-01-01',
        invoiceCurrencyName: 'EUR',
        invoiceCurrencyRate: 1,
        lang: 'en_US',
        isRefund: false,
      }),
    ).toEqual({
      OperationDate: null,
      ExchangeRateDetails: false,
      ExchangeRate: '1.0000',
      LanguageName: 'en',
      InvoicingPeriod: null,
      ReceiverTransactionReference: null,
      FileReference: null,
      ReceiverContractReference: null,
    });
  });

  test('a reference is truncated to 20 characters and a foreign currency needs the exchange rate', () => {
    const issueData = getInvoiceIssueData({
      ref: 'ABCD-2023-001-TOO-LONG',
      deliveryDate: '2023-02-01',
      invoiceDate: '2023-01-01',
      invoiceCurrencyName: 'USD',
      invoiceCurrencyRate: 1.2,
      lang: 'es_ES',
      isRefund: false,
    });
    expect(issueData.OperationDate).toBe('2023-02-01');
    expect(issueData.ExchangeRateDetails).toBe(true);
    expect(issueData.ExchangeRate).toBe('1.2000');
    expect(issueData.LanguageName).toBe('es');
    expect(issueData.FileReference).toBe('ABCD-2023-001-TOO-LO');
    expect(issueData.ReceiverTransactionReference).toBe('ABCD-2023-001-TOO-LO');
    expect(issueData.ReceiverContractReference).toBe('ABCD-2023-001-TOO-LO');
  });

  test('a refund never carries the invoicing period', () => {
    const issueData = getInvoiceIssueData({
      invoiceCurrencyName: 'EUR',
      invoiceCurrencyRate: 1,
      invoicingPeriodStart: '2023-01-01',
      invoicingPeriodEnd: '2023-01-31',
      isRefund: true,
    });
    expect(issueData.InvoicingPeriod).toBeNull();
  });

  test('a non-refund with both dates carries the period, as expected_invoice_period_document.xml', () => {
    const issueData = getInvoiceIssueData({
      invoiceCurrencyName: 'EUR',
      invoiceCurrencyRate: 1,
      invoicingPeriodStart: '2023-01-01',
      invoicingPeriodEnd: '2023-01-31',
      isRefund: false,
    });
    expect(issueData.InvoicingPeriod).toEqual({ StartDate: '2023-01-01', EndDate: '2023-01-31' });
  });
});

describe('getBatchAmounts (account_move.py:540-551)', () => {
  test('absolute signed totals; the refund multiplier makes them negative again', () => {
    const amounts = getBatchAmounts(-242, -242);
    expect(amounts.TotalInvoicesAmount).toEqual({ TotalAmount: 242, EquivalentInEuros: 242 });
    expect(amounts.TotalOutstandingAmount).toEqual({ TotalAmount: 242, EquivalentInEuros: 242 });
    expect(amounts.TotalExecutableAmount).toEqual({ TotalAmount: 242, EquivalentInEuros: 242 });
    // expected_refund_document.xml writes -242.00 for these nodes.
    expect(refundMultiplier(true) * amounts.TotalInvoicesAmount.TotalAmount).toBe(-242);
  });

  test('a multi-currency invoice keeps the two totals apart', () => {
    const amounts = getBatchAmounts(110, 100);
    expect(amounts.TotalInvoicesAmount).toEqual({ TotalAmount: 110, EquivalentInEuros: 100 });
  });
});

describe('buildSignatureIdentifiers (account_move.py:861-879)', () => {
  test('the ids of the signature in import_multiple_invoices.xml', () => {
    const identifiers = buildSignatureIdentifiers('16e396210b43c90f11328fb78cefe178860e0dd7');
    expect(identifiers.documentId).toBe('Document-16e396210b43c90f11328fb78cefe178860e0dd7');
    expect(identifiers.signatureId).toBe(
      'Signature-Document-16e396210b43c90f11328fb78cefe178860e0dd7',
    );
    expect(identifiers.keyInfoId).toBe('KeyInfo-Document-16e396210b43c90f11328fb78cefe178860e0dd7');
    expect(identifiers.signaturePropertiesId).toBe(
      'SignatureProperties-Document-16e396210b43c90f11328fb78cefe178860e0dd7',
    );
    expect(identifiers.referenceUri).toBe(
      'Reference-Document-16e396210b43c90f11328fb78cefe178860e0dd7',
    );
    expect(identifiers.signaturePolicy.url).toBe(
      'http://www.facturae.es/politica_de_firma_formato_facturae/politica_de_firma_formato_facturae_v3_1.pdf',
    );
  });
});
