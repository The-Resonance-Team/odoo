import { describe, expect, test } from 'bun:test';

import {
  pkDownloadablePayload,
  pkFailureValues,
  pkParseResponse,
  pkPayloadDownloadAction,
  pkSubmissionOutcome,
  pkSuccessMessage,
  pkSuccessValues,
  pkUnexpectedError,
} from '@odoo/addon-l10n-pk-edi-pos';

import { order, SANDBOX_TOKEN } from './fixtures';

const OK_RESPONSE = { InvoiceNumber: '9000052011142444901', Code: '100', Errors: null };
const ORDER_IDENTITY = { posReference: 'Order 00005-001', name: 'POS/0005' };

// Mirrors test_send_records_the_fbr_answer (tests/test_l10n_pk_edi_pos.py:314-362).
describe('_l10n_pk_edi_pos_parse_response (models/pos_order.py:103-114)', () => {
  test('a Code of 100 without errors and with an invoice number is accepted', () => {
    expect(pkParseResponse(OK_RESPONSE)).toBeNull();
  });

  test('the Code may be an int', () => {
    expect(pkParseResponse({ InvoiceNumber: 'X', Code: 100 })).toBeNull();
  });

  test('an error entry wins and may be a dict or a string', () => {
    expect(
      pkParseResponse({ error: { code: 'CONNECTION_ERROR', message: 'connection unsuccessful' } }),
    ).toBe('connection unsuccessful');
    expect(pkParseResponse({ error: 'not_enterprise' })).toBe('not_enterprise');
    expect(pkParseResponse({ error: { code: 'CONNECTION_ERROR' } })).toBe(
      'Unexpected error while contacting the FBR.',
    );
  });

  test('a rejected invoice reports Errors, then Response, then the default', () => {
    expect(pkParseResponse({ InvoiceNumber: '', Code: '400', Errors: 'Invalid POSID' })).toBe(
      'Invalid POSID',
    );
    expect(pkParseResponse({ Code: '400', Response: 'Bad payload' })).toBe('Bad payload');
    expect(pkParseResponse({ Code: '400' })).toBe('FBR rejected the invoice.');
  });

  test('a missing invoice number is an error even with Code 100', () => {
    expect(pkParseResponse({ InvoiceNumber: '', Code: '100', Errors: null })).toBe(
      'FBR did not return an invoice number.',
    );
  });
});

describe('_l10n_pk_edi_pos_mark_successful and _mark_failed (models/pos_order.py:339-358)', () => {
  test('an accepted order records the invoice number as QR', () => {
    expect(pkSuccessValues(OK_RESPONSE, 'test')).toEqual({
      state: 'successful_demo',
      invoiceNumber: '9000052011142444901',
      qr: '9000052011142444901',
      error: false,
    });
    expect(pkSuccessValues(OK_RESPONSE, 'prod').state).toBe('successful');
    expect(pkSuccessMessage('9000052011142444901', ORDER_IDENTITY)).toEqual({
      body: 'The FBR accepted this order under invoice number 9000052011142444901.',
      attachmentName: 'FBR Request Order00005-001.json',
    });
  });

  test('a rejected order stops invoicing', () => {
    expect(pkFailureValues('Invalid POSID')).toEqual({
      state: 'unsuccessful',
      error: 'Invalid POSID',
      toInvoice: false,
    });
  });

  test('the outcome combines the parse and the recorded values', () => {
    expect(pkSubmissionOutcome(OK_RESPONSE, 'test', ORDER_IDENTITY)).toEqual({
      outcome: 'success',
      values: {
        state: 'successful_demo',
        invoiceNumber: '9000052011142444901',
        qr: '9000052011142444901',
        error: false,
      },
      message: 'The FBR accepted this order under invoice number 9000052011142444901.',
      attachmentName: 'FBR Request Order00005-001.json',
    });
    expect(
      pkSubmissionOutcome({ Code: '400', Errors: 'Invalid POSID' }, 'test', ORDER_IDENTITY),
    ).toEqual({
      outcome: 'failure',
      values: { state: 'unsuccessful', error: 'Invalid POSID', toInvoice: false },
    });
  });

  test('an unexpected exception becomes an error message', () => {
    expect(pkUnexpectedError(new Error('connection unsuccessful'))).toBe(
      'The FBR submission failed unexpectedly: connection unsuccessful',
    );
  });
});

describe('_compute_l10n_pk_edi_pos_payload and download (models/pos_order.py:59-76)', () => {
  test('a failed Pakistani order keeps its payload downloadable', () => {
    const failed = order({ error: 'Invalid POSID' });
    const payloadJson = pkDownloadablePayload(failed, SANDBOX_TOKEN);
    expect(payloadJson).not.toBeNull();
    expect(JSON.parse(payloadJson!)['USIN']).toBe('Order00005-001');
  });

  test('nothing is downloadable without an error or outside Pakistan', () => {
    expect(pkDownloadablePayload(order({ error: null }), SANDBOX_TOKEN)).toBeNull();
    expect(
      pkDownloadablePayload(order({ countryCode: 'US', error: 'x' }), SANDBOX_TOKEN),
    ).toBeNull();
  });

  test('the download action points at the payload binary', () => {
    const action = pkPayloadDownloadAction(order({ error: 'Invalid POSID' }));
    expect(action.type).toBe('ir.actions.act_url');
    expect(action.target).toBe('new');
    expect(action.url).toBe(
      '/web/content/?model=pos.order&id=5&field=l10n_pk_edi_pos_payload' +
        '&filename=FBR+Request+Order00005-001.json&mimetype=application%2Fjson&download=true',
    );
  });
});
