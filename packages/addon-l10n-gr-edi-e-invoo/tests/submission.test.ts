import { describe, expect, test } from 'bun:test';

import {
  classifyInvoiceProxyResult,
  classifyProxyError,
  INVALID_REQUEST_MESSAGE,
  invoiceProxyRequestValues,
  planSubmission,
  providerInvoiceId,
  submissionAttachmentName,
  UNKNOWN_RESULT_MESSAGE,
  type DocumentSnapshot,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

/** Success result of Odoo 20 `tests/test_e_invoo.py` (`_success_result`). */
function successResult() {
  return {
    upstream_status: 200,
    response: {
      success: true,
      b1_auth_string: 'AUTHENTICATION-CODE',
      provider_uid: 'PROVIDER-UID',
      mark: '400001900000001',
      uid: 'MYDATA-UID',
      qrUrl: 'https://mydata.example/verify',
      inv_identifier: 'INVOICE-IDENTIFIER',
      provider_qrUrl: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
    },
  };
}

const document: DocumentSnapshot = {
  id: 1,
  datetime: '2024-01-01 12:00:00',
  state: 'invoice_pending',
};

describe('providerInvoiceId', () => {
  test('prefixes the move id with the database uuid', () => {
    expect(providerInvoiceId('db-uuid', 42)).toBe('db-uuid-42');
  });
});

describe('submissionAttachmentName', () => {
  test('replaces slashes', () => {
    expect(submissionAttachmentName('INV/2024/0001')).toBe('mydata_INV_2024_0001.xml');
  });
});

describe('invoiceProxyRequestValues', () => {
  test('formats the total and dates', () => {
    expect(
      invoiceProxyRequestValues({
        xml: '<InvoicesDoc/>',
        invoiceName: 'INV/1',
        amountTotal: 121,
        currencyDecimalPlaces: 2,
        invoiceDatetime: new Date('2024-01-01T12:00:00Z'),
        invoiceId: 'db-1',
        currencyName: 'EUR',
        issueDate: new Date('2024-01-01T00:00:00Z'),
      }),
    ).toEqual({
      xml: '<InvoicesDoc/>',
      invoice_name: 'INV/1',
      invoice_amount_total: '121.00',
      invoice_datetime: '2024-01-01 12:00:00',
      invoice_id: 'db-1',
      invoice_currency: 'EUR',
      issue_date: '2024-01-01',
    });
  });
});

describe('planSubmission', () => {
  test('skips an invoiced move, reuses a pending document, creates otherwise', () => {
    expect(planSubmission({ sentDocument: document, pendingDocument: document })).toEqual({
      action: 'skip',
    });
    expect(planSubmission({ pendingDocument: document })).toEqual({
      action: 'reuse',
      document,
    });
    expect(planSubmission({})).toEqual({ action: 'create' });
  });
});

describe('classifyInvoiceProxyResult', () => {
  test('success marks the invoice sent and the PDF pending', () => {
    expect(classifyInvoiceProxyResult(successResult())).toEqual({
      kind: 'sent',
      values: {
        state: 'invoice_sent',
        message: false,
        mydata_mark: '400001900000001',
        mydata_uid: 'MYDATA-UID',
        mydata_url: 'https://mydata.example/verify',
        mydata_authentication_code: 'AUTHENTICATION-CODE',
        provider_uid: 'PROVIDER-UID',
        provider_invoice_identifier: 'INVOICE-IDENTIFIER',
        provider_qr_url: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
        provider_pdf_state: 'pending',
        provider_pdf_error: false,
      },
      discardGeneratedPdf: true,
      unlinkOtherErrorDocuments: true,
    });
  });

  test('success needs every provider field', () => {
    const result = successResult();
    delete (result.response as Record<string, unknown>).provider_uid;
    expect(classifyInvoiceProxyResult(result)).toEqual({
      kind: 'unknown',
      message: UNKNOWN_RESULT_MESSAGE,
    });
  });

  test('success must be exactly true', () => {
    const result = successResult();
    (result.response as Record<string, unknown>).success = 'true';
    expect(classifyInvoiceProxyResult(result).kind).toBe('unknown');
  });

  test('non-dictionary results stay pending', () => {
    for (const result of [null, undefined, [], 'ok', 3]) {
      expect(classifyInvoiceProxyResult(result)).toEqual({
        kind: 'unknown',
        message: UNKNOWN_RESULT_MESSAGE,
      });
    }
  });

  test('tf1 and tf2 are transmission failures', () => {
    for (const error of ['tf1', 'tf2']) {
      expect(
        classifyInvoiceProxyResult({
          upstream_status: 200,
          response: { success: false, error },
        }),
      ).toEqual({
        kind: 'error',
        values: {
          state: 'invoice_error',
          message: `The invoice was not issued because of a transmission failure (${error.toUpperCase()}). Retry the submission.`,
        },
      });
    }
  });

  test('an upstream error is kept when the status is accepted', () => {
    for (const upstream_status of [undefined, null, 200, 400, 499]) {
      expect(
        classifyInvoiceProxyResult({
          upstream_status,
          response: { success: false, error: 'myDATA rejected the invoice' },
        }),
      ).toEqual({
        kind: 'error',
        values: { state: 'invoice_error', message: 'myDATA rejected the invoice' },
      });
    }
  });

  test('an upstream error with a server status is unknown', () => {
    for (const upstream_status of [500, 302]) {
      expect(
        classifyInvoiceProxyResult({
          upstream_status,
          response: { success: false, error: 'gateway error' },
        }).kind,
      ).toBe('unknown');
    }
  });
});

describe('classifyProxyError', () => {
  test('invalid_request writes an error document', () => {
    expect(classifyProxyError('invalid_request', 'bad payload')).toEqual({
      kind: 'document',
      values: { state: 'invoice_error', message: 'bad payload' },
    });
    expect(classifyProxyError('invalid_request', null)).toEqual({
      kind: 'document',
      values: { state: 'invoice_error', message: INVALID_REQUEST_MESSAGE },
    });
  });

  test('provider and unknown errors only set a message', () => {
    expect(classifyProxyError('e_invoo_request_failed', 'boom')).toEqual({
      kind: 'message',
      message: 'boom',
    });
    expect(classifyProxyError('e_invoo_request_failed', '')).toEqual({
      kind: 'message',
      message: UNKNOWN_RESULT_MESSAGE,
    });
    expect(classifyProxyError('timeout', 'whatever')).toEqual({
      kind: 'message',
      message: UNKNOWN_RESULT_MESSAGE,
    });
  });
});
