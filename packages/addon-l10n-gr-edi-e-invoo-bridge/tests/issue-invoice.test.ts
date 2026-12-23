import { describe, expect, test } from 'bun:test';

import {
  issueInvoiceFormValues,
  issueInvoiceRequest,
} from '@odoo/addon-l10n-gr-edi-e-invoo-bridge';

const XML = "<?xml version='1.0' encoding='UTF-8'?><InvoicesDoc/>";

const requestValues = {
  xml: XML,
  invoice_name: 'INV/2024/0001',
  invoice_amount_total: '124.00',
  invoice_datetime: '2024-01-01 10:00:00',
  invoice_id: 'db-uuid-5',
  invoice_currency: 'EUR',
  issue_date: '2024-01-01',
};

describe('issueInvoiceFormValues', () => {
  test('builds the send_invoice form in Odoo insertion order', () => {
    const values = issueInvoiceFormValues(requestValues);
    expect(values).toEqual({
      send_action: 'post_invoices',
      xml: XML,
      invoice_name: 'INV/2024/0001',
      invoice_amount_total: '124.00',
      invoice_datetime: '2024-01-01 10:00:00',
      move_id: 'db-uuid-5',
      invoice_currency: 'EUR',
      issue_date: '2024-01-01',
    });
    expect(Object.keys(values)).toEqual([
      'send_action',
      'xml',
      'invoice_name',
      'invoice_amount_total',
      'invoice_datetime',
      'move_id',
      'invoice_currency',
      'issue_date',
    ]);
  });

  test('omits falsy currency and issue date', () => {
    for (const falsy of [null, undefined, '']) {
      const values = issueInvoiceFormValues({
        ...requestValues,
        invoice_currency: falsy,
        issue_date: falsy,
      });
      expect(Object.keys(values)).toEqual([
        'send_action',
        'xml',
        'invoice_name',
        'invoice_amount_total',
        'invoice_datetime',
        'move_id',
      ]);
    }
  });
});

describe('issueInvoiceRequest', () => {
  test('multipart parts have no filename and string values', () => {
    const request = issueInvoiceRequest(requestValues);
    expect(request.endpoint).toBe('send_invoice');
    expect(request.fields.map((field) => field.name)).toEqual([
      'send_action',
      'xml',
      'invoice_name',
      'invoice_amount_total',
      'invoice_datetime',
      'move_id',
      'invoice_currency',
      'issue_date',
    ]);
    expect(request.fields.every((field) => field.filename === null)).toBe(true);
    expect(request.fields[0]).toEqual({
      name: 'send_action',
      filename: null,
      value: 'post_invoices',
    });
    expect(request.fields[5]).toEqual({ name: 'move_id', filename: null, value: 'db-uuid-5' });
  });
});
