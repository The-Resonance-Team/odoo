import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_NOTE_ERROR_STATES,
  documentRecordValues,
  documentStateForRecord,
  documentXmlTemplate,
  pickingDocumentSummary,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/
// l10n_gr_edi_document.py and stock_picking.py (Odoo 20). The send tests of
// the addon (tests/test_mydata_delivery_note.py) assert the resulting picking
// state and mark after a mocked myDATA response; the summary cases below
// mirror those outcomes.

describe('documentStateForRecord (l10n_gr_edi_document.py:19-23)', () => {
  test('a picking gets the delivery-note states', () => {
    expect(documentStateForRecord({ isStockPicking: true, isSale: true, outcome: 'sent' })).toBe(
      'delivery_note_sent',
    );
    expect(documentStateForRecord({ isStockPicking: true, isSale: true, outcome: 'error' })).toBe(
      'delivery_note_error',
    );
  });

  test('other records keep the parent invoice/bill states', () => {
    expect(documentStateForRecord({ isStockPicking: false, isSale: true, outcome: 'sent' })).toBe(
      'invoice_sent',
    );
    expect(documentStateForRecord({ isStockPicking: false, isSale: true, outcome: 'error' })).toBe(
      'invoice_error',
    );
    expect(documentStateForRecord({ isStockPicking: false, isSale: false, outcome: 'sent' })).toBe(
      'bill_sent',
    );
    expect(documentStateForRecord({ isStockPicking: false, isSale: false, outcome: 'error' })).toBe(
      'bill_error',
    );
  });
});

describe('documentRecordValues (l10n_gr_edi_document.py:25-29)', () => {
  test('a picking is linked through picking_id', () => {
    expect(documentRecordValues({ isStockPicking: true, recordId: 42 })).toEqual({
      picking_id: 42,
    });
  });

  test('another record is linked through move_id', () => {
    expect(documentRecordValues({ isStockPicking: false, recordId: 42 })).toEqual({ move_id: 42 });
  });
});

describe('documentXmlTemplate (l10n_gr_edi_document.py:31-35)', () => {
  test('a picking renders the myDATA invoice template', () => {
    expect(documentXmlTemplate({ isStockPicking: true, isPurchase: true })).toBe(
      'l10n_gr_edi.mydata_invoice',
    );
  });

  test('other records keep the parent template', () => {
    expect(documentXmlTemplate({ isStockPicking: false, isPurchase: true })).toBe(
      'l10n_gr_edi.mydata_expense_classification',
    );
    expect(documentXmlTemplate({ isStockPicking: false, isPurchase: false })).toBe(
      'l10n_gr_edi.mydata_invoice',
    );
  });
});

describe('DELIVERY_NOTE_ERROR_STATES (l10n_gr_edi_document.py:37-39)', () => {
  test('is the parent error states plus delivery_note_error', () => {
    expect([...DELIVERY_NOTE_ERROR_STATES].sort().join(',')).toBe(
      'bill_error,delivery_note_error,invoice_error',
    );
    expect(DELIVERY_NOTE_ERROR_STATES.has('delivery_note_sent')).toBe(false);
  });
});

describe('pickingDocumentSummary (stock_picking.py:86-100)', () => {
  test('no document clears the values', () => {
    expect(pickingDocumentSummary([])).toEqual({
      state: null,
      mark: null,
      attachmentId: null,
    });
  });

  test('a sent document provides state, mark and attachment', () => {
    expect(
      pickingDocumentSummary([
        { state: 'delivery_note_sent', mydataMark: '400001924190891', attachmentId: 3 },
      ]),
    ).toEqual({ state: 'delivery_note_sent', mark: '400001924190891', attachmentId: 3 });
  });

  test('documents without a sent one report the error state', () => {
    expect(pickingDocumentSummary([{ state: 'delivery_note_error' }])).toEqual({
      state: 'delivery_note_error',
      mark: null,
      attachmentId: null,
    });
  });

  test('the first sent document in model order wins', () => {
    expect(
      pickingDocumentSummary([
        { state: 'delivery_note_error' },
        { state: 'delivery_note_sent', mydataMark: 'first', attachmentId: 1 },
        { state: 'delivery_note_sent', mydataMark: 'second', attachmentId: 2 },
      ]),
    ).toEqual({ state: 'delivery_note_sent', mark: 'first', attachmentId: 1 });
  });

  test('an error document does not become sent when a later one is not sent either', () => {
    expect(
      pickingDocumentSummary([{ state: 'delivery_note_error' }, { state: 'invoice_error' }]).state,
    ).toBe('delivery_note_error');
  });
});
