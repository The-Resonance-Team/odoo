import { describe, expect, test } from 'bun:test';

import {
  lookupInvoiceData,
  planTransferNoteSend,
  sentTransferNoteValues,
  transferNoteErrorMessage,
} from '../index';

// Odoo source: odoo-old/addons/l10n_vn_edi_viettel_stock/models/stock_picking.py
// (_l10n_vn_edi_send_transfer_note :310-342) and its tests
// test_send_transfer_note_success / test_send_transfer_note_api_error.

describe('lookupInvoiceData', () => {
  test('the first lookup result is reused', () => {
    expect(
      lookupInvoiceData({ result: [{ invoiceNo: 'K24NTU01' }, { invoiceNo: 'K24NTU02' }] }),
    ).toEqual({ invoiceNo: 'K24NTU01' });
  });

  test('no lookup or no result is no data', () => {
    expect(lookupInvoiceData(null)).toBeNull();
    expect(lookupInvoiceData({})).toBeNull();
    expect(lookupInvoiceData({ result: [] })).toBeNull();
  });
});

describe('planTransferNoteSend', () => {
  test('an existing transaction id with a lookup result reuses the invoice', () => {
    expect(
      planTransferNoteSend({
        transactionId: 'existing-uuid',
        lookup: { result: [{ invoiceNo: 'K24NTU01' }] },
        jsonTransactionUuid: 'json-uuid',
      }),
    ).toEqual({ action: 'reuse', invoiceData: { invoiceNo: 'K24NTU01' } });
  });

  test('without lookup data the invoice is created with the JSON transaction id', () => {
    expect(
      planTransferNoteSend({
        transactionId: 'existing-uuid',
        lookup: {},
        jsonTransactionUuid: 'json-uuid',
      }),
    ).toEqual({ action: 'create', transactionId: 'json-uuid' });
    expect(
      planTransferNoteSend({ transactionId: null, lookup: null, jsonTransactionUuid: 'json-uuid' }),
    ).toEqual({ action: 'create', transactionId: 'json-uuid' });
  });
});

describe('transferNoteErrorMessage', () => {
  test('the generic SInvoice bad-request code becomes actionable', () => {
    expect(
      transferNoteErrorMessage('Error: BAD_REQUEST_STRING_VALUE_INFO_UPDATE_REQUIRED details'),
    ).toBe(
      'Some required template fields are missing or have invalid values. Please check the required template fields and try again.',
    );
  });

  test('other errors are unchanged', () => {
    expect(transferNoteErrorMessage('Auth failed')).toBe('Auth failed');
  });
});

describe('sentTransferNoteValues', () => {
  test('invoice number, secret code and sent flag', () => {
    expect(sentTransferNoteValues({ invoiceNo: 'K24NTU01', reservationCode: 'SEC456' })).toEqual({
      reservationCode: 'SEC456',
      invoiceNumber: 'K24NTU01',
      isSent: true,
    });
  });

  test('missing API values stay null', () => {
    expect(sentTransferNoteValues({})).toEqual({
      reservationCode: null,
      invoiceNumber: null,
      isSent: true,
    });
  });
});
