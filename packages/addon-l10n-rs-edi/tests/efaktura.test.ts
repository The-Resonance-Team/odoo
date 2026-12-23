import { describe, expect, test } from 'bun:test';

import {
  DEMO_EFAKTURA_URL,
  EFAKTURA_URL,
  efakturaHeaders,
  efakturaRequestParams,
  efakturaUrl,
  interpretEfakturaResponse,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/account_move.py:8-9 and
// _l10n_rs_edi_send :117-162.

describe('request values (_l10n_rs_edi_send, account_move.py:117-134)', () => {
  test('the demo flag selects the demo endpoint', () => {
    expect(efakturaUrl(true)).toBe(DEMO_EFAKTURA_URL);
    expect(efakturaUrl(false)).toBe(EFAKTURA_URL);
    expect(DEMO_EFAKTURA_URL).toBe(
      'https://demoefaktura.mfin.gov.rs/api/publicApi/sales-invoice/ubl',
    );
    expect(EFAKTURA_URL).toBe('https://efaktura.mfin.gov.rs/api/publicApi/sales-invoice/ubl');
  });

  test('the CIR checkbox becomes Yes or No', () => {
    expect(efakturaRequestParams({ requestId: 'req-1', sendToCir: true })).toEqual({
      requestId: 'req-1',
      sendToCir: 'Yes',
    });
    expect(efakturaRequestParams({ requestId: 'req-1', sendToCir: false })).toEqual({
      requestId: 'req-1',
      sendToCir: 'No',
    });
  });

  test('the headers carry the XML content type and the company API key', () => {
    expect(efakturaHeaders('secret')).toEqual({
      'Content-Type': 'application/xml',
      ApiKey: 'secret',
    });
  });
});

describe('response handling (_l10n_rs_edi_send, account_move.py:132-162)', () => {
  test('a connection error returns early with the connection message', () => {
    expect(
      interpretEfakturaResponse({ kind: 'connection-error', exceptionText: 'timed out' }),
    ).toEqual({
      returnsEarly: true,
      errorMessage: 'There was a problem with the connection with eFaktura: timed out',
      postMessage: 'There was a problem with the connection with eFaktura: timed out',
    });
  });

  test('an HTTP error uses ErrorCode and Message from a JSON body', () => {
    expect(
      interpretEfakturaResponse({
        kind: 'http-error',
        statusCode: 400,
        reason: 'Bad Request',
        bodyText: '{"ErrorCode": "S001", "Message": "Invalid invoice"}',
        httpErrorText: '400 Client Error',
      }),
    ).toEqual({
      returnsEarly: true,
      errorMessage: 'S001: Invalid invoice',
      postMessage: 'S001: Invalid invoice',
    });
  });

  test('a missing ErrorCode or Message falls back to the status and reason', () => {
    expect(
      interpretEfakturaResponse({
        kind: 'http-error',
        statusCode: 422,
        reason: 'Unprocessable Entity',
        bodyText: '{"Message": "Bad"}',
        httpErrorText: '422 Client Error',
      }).errorMessage,
    ).toBe('422: Bad');
    expect(
      interpretEfakturaResponse({
        kind: 'http-error',
        statusCode: 500,
        reason: 'Internal Server Error',
        bodyText: '{}',
        httpErrorText: '500 Server Error',
      }).errorMessage,
    ).toBe('500: Internal Server Error');
  });

  test('a non-JSON HTTP error body reports the invalid response', () => {
    expect(
      interpretEfakturaResponse({
        kind: 'http-error',
        statusCode: 502,
        reason: 'Bad Gateway',
        bodyText: '<html>bad gateway</html>',
        httpErrorText: '502 Server Error: Bad Gateway',
      }),
    ).toEqual({
      returnsEarly: true,
      errorMessage: 'eFaktura returned an invalid response: 502 Server Error: Bad Gateway',
      postMessage: 'eFaktura returned an invalid response: 502 Server Error: Bad Gateway',
    });
  });

  test('a successful JSON response records the sent state and the invoice ids', () => {
    expect(
      interpretEfakturaResponse({
        kind: 'response',
        bodyText: '{"InvoiceId": "inv-1", "PurchaseInvoiceId": "pur-1", "SalesInvoiceId": "sal-1"}',
      }),
    ).toEqual({
      returnsEarly: false,
      errorMessage: null,
      postMessage: null,
      moveValues: {
        l10n_rs_edi_state: 'sent',
        l10n_rs_edi_error: null,
        l10n_rs_edi_invoice: 'inv-1',
        l10n_rs_edi_purchase_invoice: 'pur-1',
        l10n_rs_edi_sales_invoice: 'sal-1',
      },
    });
  });

  test('a successful response without ids still marks the move sent', () => {
    const result = interpretEfakturaResponse({ kind: 'response', bodyText: '{}' });
    expect(result.moveValues).toEqual({
      l10n_rs_edi_state: 'sent',
      l10n_rs_edi_error: null,
      l10n_rs_edi_invoice: null,
      l10n_rs_edi_purchase_invoice: null,
      l10n_rs_edi_sales_invoice: null,
    });
  });

  test('an unparsable successful response marks the move failed', () => {
    expect(
      interpretEfakturaResponse({
        kind: 'response',
        bodyText: 'not json',
        jsonErrorText: 'Expecting value: line 1 column 1 (char 0)',
      }),
    ).toEqual({
      returnsEarly: false,
      errorMessage: 'Invalid response from eFaktura: Expecting value: line 1 column 1 (char 0)',
      postMessage: null,
      moveValues: {
        l10n_rs_edi_state: 'sending_failed',
        l10n_rs_edi_error:
          'Invalid response from eFaktura: Expecting value: line 1 column 1 (char 0)',
        l10n_rs_edi_invoice: null,
        l10n_rs_edi_purchase_invoice: null,
        l10n_rs_edi_sales_invoice: null,
      },
    });
  });

  test('a non-object JSON body is treated as empty, not a crash', () => {
    const result = interpretEfakturaResponse({ kind: 'response', bodyText: '[1, 2]' });
    expect(result.moveValues?.l10n_rs_edi_state).toBe('sent');
    expect(result.moveValues?.l10n_rs_edi_invoice).toBeNull();
  });
});
