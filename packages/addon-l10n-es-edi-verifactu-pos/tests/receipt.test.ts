import { describe, expect, test } from 'bun:test';

import {
  posReceiptData,
  printerQrValue,
  receiptInvoiceLabel,
  type PosReceiptData,
} from '@odoo/addon-l10n-es-edi-verifactu-pos';

function receipt(): PosReceiptData {
  return {
    image: { logo: 'logo' },
    conditions: { basic_receipt: false },
    extra_data: { order_name: 'Order 1' },
    order: { id: 1 },
  };
}

describe('POS receipt data', () => {
  // l10n_es_edi_verifactu_pos/receipt/pos_order_receipt.py:9-16
  test('nothing is added without a Veri*Factu QR code', () => {
    const data = receipt();
    expect(posReceiptData(data, { qr: null, invoiceName: null })).toBe(data);
  });

  test('the QR image, the condition and the invoice name are added', () => {
    const data = receipt();
    const loaded = posReceiptData(data, {
      qr: { code: '/report/barcode/?x', imageDataUri: 'data:image/png;base64,QQ==' },
      invoiceName: '1/000001',
    });
    expect(loaded).toEqual({
      image: { logo: 'logo', l10n_es_edi_verifactu_qr_code: 'data:image/png;base64,QQ==' },
      conditions: { basic_receipt: false, l10n_es_edi_verifactu_pos: true },
      extra_data: { order_name: 'Order 1', invoice_name: '1/000001' },
      order: { id: 1 },
    });
    expect(data.image).toEqual({ logo: 'logo' });
  });

  test('no invoice name means an empty string', () => {
    const loaded = posReceiptData(receipt(), {
      qr: { code: '/report/barcode/?x', imageDataUri: 'data:image/png;base64,QQ==' },
      invoiceName: null,
    });
    expect(loaded.extra_data.invoice_name).toBe('');
  });

  test('the invoice label marks simplified receipts only with a sequence number', () => {
    // receipt/pos_order_receipt.xml:7
    expect(receiptInvoiceLabel({ sequenceNumber: 0, invoiceName: 'INV/2019/00026' })).toBe(
      'Invoice: INV/2019/00026',
    );
    expect(receiptInvoiceLabel({ sequenceNumber: 1, invoiceName: '1/000001' })).toBe(
      'Simplified Invoice: 1/000001',
    );
  });

  test('the printer QR value prefixes the POS base URL', () => {
    // generate_printer_data.js:8-19
    expect(printerQrValue({ qrCode: '/report/barcode/?x', baseUrl: 'https://pos.example' })).toBe(
      'https://pos.example/report/barcode/?x',
    );
    expect(printerQrValue({ qrCode: null, baseUrl: 'https://pos.example' })).toBeNull();
  });
});
