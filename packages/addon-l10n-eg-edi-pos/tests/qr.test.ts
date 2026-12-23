import { describe, expect, test } from 'bun:test';

import { ETA_INVOICE_DOMAINS, etaReceiptQrUrl, receiptQrValue } from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:331-343,
// receipt/pos_order_receipt.py:7-11,
// static/src/overrides/app/utils/generate_printer_data.js:6-17 and
// l10n_eg_edi_eta/lib/eta_client.py:69-70 (Odoo 20 @ 67611077d3ee).

const dateOrder = new Date(Date.UTC(2026, 0, 2, 3, 4, 5));

describe('_l10n_eg_edi_pos_get_qr_url (pos_order.py:331-343)', () => {
  test('the invoice domains are the parent client values', () => {
    expect(ETA_INVOICE_DOMAINS).toEqual({
      production: 'https://invoicing.eta.gov.eg',
      preproduction: 'https://preprod.invoicing.eta.gov.eg',
    });
  });

  test('builds the ETA receipt search URL', () => {
    expect(
      etaReceiptQrUrl({
        uuid: 'abc',
        dateOrder,
        amountTotal: 114.86,
        sellerRin: '111222333',
        isProduction: true,
      }),
    ).toBe(
      'https://invoicing.eta.gov.eg/receipts/search/abc/share/2026-01-02T03:04:05Z#Total:114.86,IssuerRIN:111222333',
    );
  });

  test('pre-production uses the preprod domain', () => {
    expect(
      etaReceiptQrUrl({
        uuid: 'abc',
        dateOrder,
        amountTotal: 1,
        sellerRin: '1',
        isProduction: false,
      }),
    ).toBe(
      'https://preprod.invoicing.eta.gov.eg/receipts/search/abc/share/2026-01-02T03:04:05Z#Total:1.0,IssuerRIN:1',
    );
  });

  test('the amount is Python float repr, and an unset RIN is empty', () => {
    const url = (amountTotal: number): string =>
      etaReceiptQrUrl({ uuid: 'u', dateOrder, amountTotal, sellerRin: null, isProduction: true });
    expect(url(100)).toContain('#Total:100.0,IssuerRIN:');
    expect(url(0.00001)).toContain('#Total:1e-05,');
    expect(url(1e16)).toContain('#Total:1e+16,');
    expect(url(1234567890123456)).toContain('#Total:1234567890123456.0,');
  });

  test('no uuid means no URL', () => {
    expect(
      etaReceiptQrUrl({
        uuid: null,
        dateOrder,
        amountTotal: 1,
        sellerRin: '1',
        isProduction: true,
      }),
    ).toBe('');
    expect(
      etaReceiptQrUrl({ uuid: '', dateOrder, amountTotal: 1, sellerRin: '1', isProduction: false }),
    ).toBe('');
  });
});

describe('receipt QR decision (pos_order_receipt.py:7-11, generate_printer_data.js:6-17)', () => {
  test('an EG company with a stored QR adds it', () => {
    expect(receiptQrValue({ fiscalCountryCode: 'EG', orderQr: 'https://eta/qr' })).toBe(
      'https://eta/qr',
    );
  });

  test('a non-EG company or no QR adds nothing', () => {
    expect(receiptQrValue({ fiscalCountryCode: 'US', orderQr: 'https://eta/qr' })).toBeNull();
    expect(receiptQrValue({ fiscalCountryCode: 'EG', orderQr: '' })).toBeNull();
    expect(receiptQrValue({ fiscalCountryCode: 'EG', orderQr: null })).toBeNull();
    expect(receiptQrValue({ fiscalCountryCode: null, orderQr: 'https://eta/qr' })).toBeNull();
  });
});
