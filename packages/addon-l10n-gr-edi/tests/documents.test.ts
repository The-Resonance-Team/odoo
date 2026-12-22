import { describe, expect, test } from 'bun:test';

import {
  attachmentName,
  documentState,
  errorDocumentValues,
  MYDATA_ERROR_STATES,
  planSendResult,
  sentDocumentValues,
  xmlTemplateForRecord,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/l10n_gr_edi_document.py (Odoo 20).

describe('documentState (l10n_gr_edi_document.py:99-104)', () => {
  test('sale documents use the invoice states', () => {
    expect(documentState(true, 'sent')).toBe('invoice_sent');
    expect(documentState(true, 'error')).toBe('invoice_error');
  });

  test('purchase documents use the bill states', () => {
    expect(documentState(false, 'sent')).toBe('bill_sent');
    expect(documentState(false, 'error')).toBe('bill_error');
  });
});

describe('xmlTemplateForRecord (l10n_gr_edi_document.py:110-112)', () => {
  test('purchase documents render the expense classification', () => {
    expect(xmlTemplateForRecord(true)).toBe('l10n_gr_edi.mydata_expense_classification');
    expect(xmlTemplateForRecord(false)).toBe('l10n_gr_edi.mydata_invoice');
  });
});

describe('MYDATA_ERROR_STATES (l10n_gr_edi_document.py:114-115)', () => {
  test('contains the two error states', () => {
    expect([...MYDATA_ERROR_STATES]).toEqual(['invoice_error', 'bill_error']);
  });
});

describe('attachmentName (l10n_gr_edi_document.py:118-168)', () => {
  test('replaces slashes in the record name', () => {
    expect(attachmentName('INV/2024/00001')).toBe('mydata_INV_2024_00001.xml');
    expect(attachmentName('BILL/1')).toBe('mydata_BILL_1.xml');
  });
});

describe('document values (l10n_gr_edi_document.py:118-167)', () => {
  test('error values carry the state and message', () => {
    expect(errorDocumentValues({ moveId: 7, isSale: true, error: 'boom' })).toEqual({
      move_id: 7,
      state: 'invoice_error',
      message: 'boom',
    });
  });

  test('sent values carry the marks and URL', () => {
    expect(
      sentDocumentValues({
        moveId: 7,
        isSale: false,
        mark: '400001',
        clsMark: '400002',
        url: 'https://example.test/qr',
      }),
    ).toEqual({
      move_id: 7,
      state: 'bill_sent',
      mydata_mark: '400001',
      mydata_cls_mark: '400002',
      mydata_url: 'https://example.test/qr',
    });
    expect(
      sentDocumentValues({ moveId: 7, isSale: true, mark: '1', url: 'u' }).mydata_cls_mark,
    ).toBeNull();
  });
});

describe('planSendResult (l10n_gr_edi_document.py:169-207)', () => {
  test('a top-level error fails every sent move without XML', () => {
    expect(planSendResult({ error: 'HTTP 500' }, 2)).toEqual([
      { index: 0, kind: 'error', error: 'HTTP 500', hasXml: false },
      { index: 1, kind: 'error', error: 'HTTP 500', hasXml: false },
    ]);
  });

  test('indexed responses become sent or error actions with XML', () => {
    expect(
      planSendResult(
        {
          0: { mydata_mark: '400001', mydata_url: 'https://qr/1' },
          1: { error: '[201] bad mark.' },
        },
        2,
      ),
    ).toEqual([
      {
        index: 0,
        kind: 'sent',
        mark: '400001',
        clsMark: undefined,
        url: 'https://qr/1',
        hasXml: true,
      },
      { index: 1, kind: 'error', error: '[201] bad mark.', hasXml: true },
    ]);
  });

  test('a classification mark is carried for bills', () => {
    expect(
      planSendResult({ 0: { mydata_mark: '1', mydata_cls_mark: '2', mydata_url: 'u' } }, 1)[0],
    ).toEqual({ index: 0, kind: 'sent', mark: '1', clsMark: '2', url: 'u', hasXml: true });
  });

  test('an empty response plans nothing', () => {
    expect(planSendResult({}, 1)).toEqual([]);
  });
});
