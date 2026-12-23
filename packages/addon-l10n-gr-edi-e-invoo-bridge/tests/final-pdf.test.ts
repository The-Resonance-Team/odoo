import { describe, expect, test } from 'bun:test';

import {
  E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
  E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE,
  E_INVOO_PDF_COMPLETION_ERROR_MESSAGE,
  E_INVOO_TOKEN_NOT_SET,
  EInvooAuthenticationError,
  finalPdfUploadDocument,
  finalPdfUploadErrorOutcome,
  finalPdfUploadOutcome,
  finalPdfUploadPlan,
  finalPdfUploadRequest,
  parentTokenFromQrUrl,
  type FinalPdfUploadPlan,
  type PdfDocumentSnapshot,
} from '@odoo/addon-l10n-gr-edi-e-invoo-bridge';

const PDF = new TextEncoder().encode('%PDF-1.4 final invoice');
const PDF_B64 = 'JVBERi0xLjQgZmluYWwgaW52b2ljZQ==';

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

const baseInput = {
  documents: [document()],
  apiToken: 'token',
  pdfAttachmentRaw: PDF,
  invoicePdfReportRaw: null,
  invoiceId: 'db-uuid-5',
};

function uploadPlan(plan: FinalPdfUploadPlan) {
  if (plan.kind !== 'upload') {
    throw new Error(`expected an upload plan, got ${plan.kind}`);
  }
  return plan;
}

function errorMessage(plan: FinalPdfUploadPlan): string | null {
  return plan.kind === 'error' ? plan.documentValues.provider_pdf_error : null;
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

describe('finalPdfUploadDocument', () => {
  test('first issued document with a provider identifier', () => {
    const skipped = document({ id: 1, providerInvoiceIdentifier: null });
    const selected = document({ id: 2 });
    expect(finalPdfUploadDocument([skipped, selected])).toEqual(selected);
  });

  test('nothing when there is no identifier, no issued state or the PDF was sent', () => {
    expect(finalPdfUploadDocument([document({ providerInvoiceIdentifier: null })])).toBeNull();
    expect(finalPdfUploadDocument([document({ providerInvoiceIdentifier: '' })])).toBeNull();
    expect(finalPdfUploadDocument([document({ state: 'invoice_pending' })])).toBeNull();
    expect(finalPdfUploadDocument([document({ providerPdfState: 'sent' })])).toBeNull();
    expect(finalPdfUploadDocument([])).toBeNull();
  });
});

describe('finalPdfUploadRequest', () => {
  test('base64-encodes the PDF with padding', () => {
    const encode = (text: string) =>
      finalPdfUploadRequest({
        invoiceId: 'db-uuid-5',
        parentToken: 'PARENT-TOKEN',
        pdfContent: new TextEncoder().encode(text),
      }).pdf_b64;
    expect(encode('%PDF-1.4 final invoice')).toBe(PDF_B64);
    expect(encode('abc')).toBe('YWJj');
    expect(encode('ab')).toBe('YWI=');
    expect(encode('a')).toBe('YQ==');
    expect(encode('')).toBe('');
  });
});

describe('finalPdfUploadPlan', () => {
  test('skips without a document or when the PDF was sent', () => {
    expect(finalPdfUploadPlan({ ...baseInput, documents: [] })).toEqual({ kind: 'skip' });
    expect(
      finalPdfUploadPlan({ ...baseInput, documents: [document({ providerPdfState: 'sent' })] }),
    ).toEqual({ kind: 'skip' });
  });

  test('a missing API token errors with the token message', () => {
    expect(finalPdfUploadPlan({ ...baseInput, apiToken: false })).toEqual({
      kind: 'error',
      document: document(),
      documentValues: { provider_pdf_state: 'error', provider_pdf_error: E_INVOO_TOKEN_NOT_SET },
      invoiceError: {
        error_title: 'Error when completing electronic invoicing',
        errors: [E_INVOO_TOKEN_NOT_SET],
      },
    });
  });

  test('missing PDF content errors', () => {
    expect(errorMessage(finalPdfUploadPlan({ ...baseInput, pdfAttachmentRaw: null }))).toBe(
      E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE,
    );
    expect(
      errorMessage(
        finalPdfUploadPlan({
          ...baseInput,
          pdfAttachmentRaw: new Uint8Array(),
          invoicePdfReportRaw: new Uint8Array(),
        }),
      ),
    ).toBe(E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE);
  });

  test('a missing parent token errors', () => {
    expect(
      errorMessage(
        finalPdfUploadPlan({ ...baseInput, documents: [document({ providerQrUrl: null })] }),
      ),
    ).toBe(E_INVOO_MISSING_PDF_OR_TOKEN_MESSAGE);
  });

  test('uploads the send-data PDF with the provider id and parent token', () => {
    expect(finalPdfUploadPlan(baseInput)).toEqual({
      kind: 'upload',
      document: document(),
      request: {
        invoice_id: 'db-uuid-5',
        parent_token: 'PARENT-TOKEN',
        pdf_b64: PDF_B64,
      },
    });
  });

  test('falls back to the attached invoice PDF, including for empty bytes', () => {
    const fallback = uploadPlan(
      finalPdfUploadPlan({ ...baseInput, pdfAttachmentRaw: null, invoicePdfReportRaw: PDF }),
    );
    expect(fallback.request.pdf_b64).toBe(PDF_B64);
    const emptyAttachment = uploadPlan(
      finalPdfUploadPlan({
        ...baseInput,
        pdfAttachmentRaw: new Uint8Array(),
        invoicePdfReportRaw: PDF,
      }),
    );
    expect(emptyAttachment.request.pdf_b64).toBe(PDF_B64);
  });
});

describe('finalPdfUploadOutcome', () => {
  test('a 2xx upstream status marks the PDF sent', () => {
    expect(finalPdfUploadOutcome({ upstream_status: 200, response: null })).toEqual({
      documentValues: { provider_pdf_state: 'sent', provider_pdf_error: false },
      invoiceError: null,
    });
    expect(finalPdfUploadOutcome({ upstream_status: 204 }).documentValues).toEqual({
      provider_pdf_state: 'sent',
      provider_pdf_error: false,
    });
  });

  test('a failed status uses the provider error or the default', () => {
    expect(
      finalPdfUploadOutcome({ upstream_status: 500, response: { error: 'provider exploded' } }),
    ).toEqual({
      documentValues: { provider_pdf_state: 'error', provider_pdf_error: 'provider exploded' },
      invoiceError: {
        error_title: 'Error when completing electronic invoicing',
        errors: ['provider exploded'],
      },
    });
    expect(finalPdfUploadOutcome({ upstream_status: 500, response: null }).documentValues).toEqual({
      provider_pdf_state: 'error',
      provider_pdf_error: E_INVOO_PDF_COMPLETION_ERROR_MESSAGE,
    });
    expect(finalPdfUploadOutcome({ upstream_status: 0 }).documentValues).toEqual({
      provider_pdf_state: 'error',
      provider_pdf_error: E_INVOO_PDF_COMPLETION_ERROR_MESSAGE,
    });
    expect(
      finalPdfUploadOutcome({ upstream_status: 500, response: { error: '' } }).documentValues,
    ).toEqual({
      provider_pdf_state: 'error',
      provider_pdf_error: E_INVOO_PDF_COMPLETION_ERROR_MESSAGE,
    });
  });

  test('an authentication error is caught as a request error by the PDF step', () => {
    const message = new EInvooAuthenticationError().message;
    expect(finalPdfUploadErrorOutcome(message).documentValues).toEqual({
      provider_pdf_state: 'error',
      provider_pdf_error: E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
    });
  });

  test('a request error outcome records the message on both sides', () => {
    expect(finalPdfUploadErrorOutcome('boom')).toEqual({
      documentValues: { provider_pdf_state: 'error', provider_pdf_error: 'boom' },
      invoiceError: {
        error_title: 'Error when completing electronic invoicing',
        errors: ['boom'],
      },
    });
  });
});
