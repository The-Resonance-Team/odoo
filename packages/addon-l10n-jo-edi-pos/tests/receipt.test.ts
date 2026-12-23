import { describe, expect, test } from 'bun:test';

import {
  JO_POS_INVOICE_WARNING,
  joPosFeedbackError,
  joPosInvoiceButtonBlocked,
  joPosQrCodeSrc,
  joPosReceiptHeader,
  joPosReceiptQr,
  joPosReturnReason,
  joPosShouldAskReturnReason,
  joPosShowEdiStatus,
  joPosTicketStatus,
} from '@odoo/addon-l10n-jo-edi-pos';

// Ported from odoo-old/addons/l10n_jo_edi_pos/static/src and
// receipt/pos_order_receipt.{py,xml} (Odoo 20 @ 67611077d3ee), with
// point_of_sale/static/src/utils.js:81-83 for qrCodeSrc.

describe('QR code source (point_of_sale utils.js:81-83)', () => {
  test('the barcode report URL of a QR value', () => {
    expect(joPosQrCodeSrc('abc')).toBe('/report/barcode/QR/abc?width=200&height=200');
    expect(joPosQrCodeSrc('a b/c')).toBe('/report/barcode/QR/a%20b%2Fc?width=200&height=200');
    expect(joPosQrCodeSrc('abc', { size: 100 })).toBe(
      '/report/barcode/QR/abc?width=100&height=100',
    );
  });

  test('an unset JS Char is false and encodes as false', () => {
    expect(joPosQrCodeSrc(false)).toBe('/report/barcode/QR/false?width=200&height=200');
    expect(joPosQrCodeSrc(null)).toBe('/report/barcode/QR/null?width=200&height=200');
  });
});

describe('receipt QR data (receipt/pos_order_receipt.py:9-16, generate_printer_data.js:8-16)', () => {
  test('only a Jordan company adds the QR', () => {
    expect(joPosReceiptQr('JO', 'qr-value')).toBe(
      '/report/barcode/QR/qr-value?width=200&height=200',
    );
    expect(joPosReceiptQr('US', 'qr-value')).toBeNull();
    expect(joPosReceiptQr(null, 'qr-value')).toBeNull();
  });
});

describe('receipt header notices (receipt/pos_order_receipt.xml:4-9)', () => {
  test('a demo order says so first', () => {
    expect(joPosReceiptHeader({ state: 'demo', enabled: true, qr: 'qr' })).toBe(
      'THIS IS A DEMO RECEIPT',
    );
  });

  test('an enabled order without QR has no fiscal value', () => {
    expect(joPosReceiptHeader({ state: null, enabled: true, qr: null })).toBe(
      'RECEIPT WITHOUT FISCAL VALUE',
    );
    expect(joPosReceiptHeader({ state: 'sent', enabled: true, qr: 'qr' })).toBeNull();
    expect(joPosReceiptHeader({ state: null, enabled: false, qr: null })).toBeNull();
  });
});

describe('POS frontend decisions (invoice_button.js, ticket_screen.js, feedback_screen.js)', () => {
  test('invoicing is blocked until the order was sent', () => {
    expect(joPosInvoiceButtonBlocked({ enabled: true, state: null })).toBe(true);
    expect(joPosInvoiceButtonBlocked({ enabled: true, state: 'to_send' })).toBe(true);
    expect(joPosInvoiceButtonBlocked({ enabled: true, state: 'sent' })).toBe(false);
    expect(joPosInvoiceButtonBlocked({ enabled: true, state: 'demo' })).toBe(false);
    expect(joPosInvoiceButtonBlocked({ enabled: false, state: null })).toBe(false);
    expect(JO_POS_INVOICE_WARNING).toEqual({
      title: 'Odoo Warning',
      message:
        'Please synchronize this order with JoFotara first by clicking on Details > JoFotara (Jordan)',
    });
  });

  test('the ticket status column and labels', () => {
    expect(joPosShowEdiStatus(true)).toBe(true);
    expect(joPosShowEdiStatus(false)).toBe(false);
    expect(joPosTicketStatus('to_send')).toBe('To Send');
    expect(joPosTicketStatus('sent')).toBe('Sent');
    expect(joPosTicketStatus('demo')).toBe('Sent (Demo)');
    expect(joPosTicketStatus(null)).toBe('');
    expect(joPosTicketStatus('other')).toBe('');
  });

  test('Jordan refunds ask for a return reason and only a non-empty answer is kept', () => {
    expect(joPosShouldAskReturnReason('JO')).toBe(true);
    expect(joPosShouldAskReturnReason('US')).toBe(false);
    expect(joPosShouldAskReturnReason(null)).toBe(false);
    expect(joPosReturnReason('change price')).toBe('change price');
    expect(joPosReturnReason('')).toBeNull();
    expect(joPosReturnReason(null)).toBeNull();
  });

  test('the feedback screen alert body', () => {
    expect(joPosFeedbackError({ loading: true, error: 'boom' })).toBeNull();
    expect(joPosFeedbackError({ loading: false, error: null })).toBeNull();
    expect(joPosFeedbackError({ loading: false, error: 'boom' })).toBe(
      'The receipt is stuck due to an Error.\n' +
        'To send it, go to Orders > Select the Order > Details > JoFotara or Backend > Orders > Select the Order > JoFotara.\n\n' +
        'Error message:\nboom',
    );
  });
});
