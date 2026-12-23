import { describe, expect, test } from 'bun:test';

import {
  finalPdfDocument,
  finalPdfUploadRequest,
  parentTokenFromQrUrl,
  PDF_UPLOAD_ERROR_MESSAGE,
  pdfUploadErrorMessage,
  pdfUploadOutcome,
  pdfUploadResult,
  type PdfDocumentSnapshot,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

const PDF = new TextEncoder().encode('%PDF-1.4 final invoice');

function document(overrides: Partial<PdfDocumentSnapshot> = {}): PdfDocumentSnapshot {
  return {
    id: 1,
    state: 'invoice_sent',
    providerInvoiceIdentifier: 'INVOICE-IDENTIFIER',
    providerQrUrl: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
    providerPdfState: 'pending',
    ...overrides,
  };
}

describe('parentTokenFromQrUrl', () => {
  test('last path segment', () => {
    expect(parentTokenFromQrUrl('https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN')).toBe(
      'PARENT-TOKEN',
    );
    expect(parentTokenFromQrUrl('https://e-invoo.com/veriry/ID/TOKEN/')).toBe('TOKEN');
    expect(parentTokenFromQrUrl('https://e-invoo.com/a/b?x=1#frag')).toBe('b');
    expect(parentTokenFromQrUrl('plain/path')).toBe('path');
  });

  test('no path means no token', () => {
    expect(parentTokenFromQrUrl('https://e-invoo.com')).toBe(false);
    expect(parentTokenFromQrUrl('https://e-invoo.com/')).toBe(false);
    expect(parentTokenFromQrUrl('')).toBe(false);
    expect(parentTokenFromQrUrl(null)).toBe(false);
    expect(parentTokenFromQrUrl(undefined)).toBe(false);
  });
});

describe('finalPdfDocument', () => {
  test('first issued document with a provider identifier', () => {
    const skipped = document({ id: 1, providerInvoiceIdentifier: null });
    const selected = document({ id: 2 });
    expect(finalPdfDocument([skipped, selected])).toEqual(selected);
  });

  test('nothing when no identifier or already sent', () => {
    expect(finalPdfDocument([document({ providerInvoiceIdentifier: null })])).toBeNull();
    expect(finalPdfDocument([document({ providerPdfState: 'sent' })])).toBeNull();
    expect(finalPdfDocument([document({ state: 'invoice_pending' })])).toBeNull();
    expect(finalPdfDocument([])).toBeNull();
  });
});

describe('finalPdfUploadRequest', () => {
  test('base64-encodes the PDF', () => {
    const request = finalPdfUploadRequest({
      invoiceId: 'db-uuid-5',
      parentToken: 'PARENT-TOKEN',
      pdfContent: PDF,
    });
    expect(request).toEqual({
      invoice_id: 'db-uuid-5',
      parent_token: 'PARENT-TOKEN',
      pdf_b64: Buffer.from(PDF).toString('base64'),
    });
    expect(new Uint8Array(Buffer.from(request.pdf_b64, 'base64'))).toEqual(PDF);
  });
});

describe('pdfUploadOutcome', () => {
  test('2xx only', () => {
    for (const status of [200, 204, 299]) {
      expect(pdfUploadOutcome(status)).toBe(true);
    }
    for (const status of [199, 300, 404, undefined, null]) {
      expect(pdfUploadOutcome(status)).toBe(false);
    }
  });
});

describe('pdfUploadErrorMessage', () => {
  test('provider messages replace the default only for known codes', () => {
    expect(pdfUploadErrorMessage('invalid_request', 'custom')).toBe('custom');
    expect(pdfUploadErrorMessage('e_invoo_request_failed', 'custom')).toBe('custom');
    expect(pdfUploadErrorMessage('invalid_request', null)).toBe(PDF_UPLOAD_ERROR_MESSAGE);
    expect(pdfUploadErrorMessage('other', 'custom')).toBe(PDF_UPLOAD_ERROR_MESSAGE);
  });
});

describe('pdfUploadResult', () => {
  test('success marks the PDF sent', () => {
    expect(pdfUploadResult(true, 'ignored')).toEqual({
      documentValues: { provider_pdf_state: 'sent', provider_pdf_error: false },
      invoiceError: null,
    });
  });

  test('failure records the error on the document and the invoice data', () => {
    expect(pdfUploadResult(false, 'upload failed')).toEqual({
      documentValues: { provider_pdf_state: 'error', provider_pdf_error: 'upload failed' },
      invoiceError: {
        error_title: 'Error when completing electronic invoicing',
        errors: ['upload failed'],
      },
    });
  });
});
