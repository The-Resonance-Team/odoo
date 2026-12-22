import { describe, expect, test } from 'bun:test';

import { planInvoiceCreation, sentInvoiceValues } from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
// _l10n_vn_edi_send_invoice (:385-427), Odoo 20 @ 67611077d3ee.

describe('planInvoiceCreation (account_move.py:398-416)', () => {
  test('a first send stores the JSON uuid and creates', () => {
    expect(planInvoiceCreation({ transactionId: null, jsonTransactionUuid: 'uuid-1' })).toEqual({
      transactionId: 'uuid-1',
      lookup: false,
      create: true,
      invoiceData: {},
    });
  });

  test('an existing transaction id is looked up first', () => {
    expect(
      planInvoiceCreation({
        transactionId: 'uuid-0',
        jsonTransactionUuid: 'uuid-1',
        lookupResult: { result: [{ invoiceNo: 'K24TUT01' }] },
      }),
    ).toEqual({
      transactionId: 'uuid-0',
      lookup: true,
      create: false,
      invoiceData: { invoiceNo: 'K24TUT01' },
    });
  });

  test('a lookup without result keeps the id and creates', () => {
    expect(
      planInvoiceCreation({
        transactionId: 'uuid-0',
        jsonTransactionUuid: 'uuid-1',
        lookupResult: { result: [] },
      }),
    ).toEqual({ transactionId: 'uuid-0', lookup: true, create: true, invoiceData: {} });
  });

  test('an empty result record still creates', () => {
    expect(
      planInvoiceCreation({
        transactionId: 'uuid-0',
        jsonTransactionUuid: 'uuid-1',
        lookupResult: { result: [{}] },
      }).create,
    ).toBe(true);
  });
});

describe('sentInvoiceValues (account_move.py:418-422)', () => {
  test('the SInvoice answer fills the sent values', () => {
    expect(sentInvoiceValues({ invoiceNo: 'K24TUT01', reservationCode: '123456' })).toEqual({
      l10n_vn_edi_reservation_code: '123456',
      l10n_vn_edi_invoice_number: 'K24TUT01',
      l10n_vn_edi_invoice_state: 'sent',
    });
  });

  test('missing answer keys become null', () => {
    expect(sentInvoiceValues({})).toEqual({
      l10n_vn_edi_reservation_code: null,
      l10n_vn_edi_invoice_number: null,
      l10n_vn_edi_invoice_state: 'sent',
    });
  });
});
