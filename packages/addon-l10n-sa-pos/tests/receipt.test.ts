import { describe, expect, test } from 'bun:test';

import {
  applySaReceiptData,
  isSimplifiedReceipt,
  saReceiptTemplateFlags,
  shouldGenerateSaQrCode,
  type SaReceiptTemplateInput,
} from '@odoo/addon-l10n-sa-pos';

describe('order_receipt_generate_data / generateReceiptData (pos_order_receipt.py:12-19, generate_printer_data.js:7-16)', () => {
  test('a non-SA company leaves the data untouched', () => {
    const data = { image: { logo: 'logo.png' }, conditions: { other: true } };
    expect(applySaReceiptData(data, { isSaCompany: false, qrCode: 'qr' })).toEqual({
      image: { logo: 'logo.png' },
      conditions: { other: true },
    });
  });

  test('a SA company sets code_sa and the QR image, keeping other keys', () => {
    const data = { image: { logo: 'logo.png' }, conditions: { other: true } };
    expect(
      applySaReceiptData(data, { isSaCompany: true, qrCode: 'data:image/svg+xml;base64,AAA' }),
    ).toEqual({
      image: { logo: 'logo.png', sa_qr_code: 'data:image/svg+xml;base64,AAA' },
      conditions: { other: true, code_sa: true },
    });
  });

  test('the input is not mutated', () => {
    const data = { image: {}, conditions: {} };
    applySaReceiptData(data, { isSaCompany: true, qrCode: 'qr' });
    expect(data).toEqual({ image: {}, conditions: {} });
  });

  test('the printer path can store false when no QR is generated', () => {
    const data = applySaReceiptData(
      { image: {}, conditions: {} },
      {
        isSaCompany: true,
        qrCode: false,
      },
    );
    expect(data.image.sa_qr_code).toBe(false);
    expect(data.conditions.code_sa).toBe(true);
  });
});

describe('generateQrcode decision (pos_order.js:10-25)', () => {
  test('only a SA company and a non-settlement order gets a QR', () => {
    expect(shouldGenerateSaQrCode(true, false)).toBe(true);
    expect(shouldGenerateSaQrCode(true, true)).toBe(false);
    expect(shouldGenerateSaQrCode(false, false)).toBe(false);
    expect(shouldGenerateSaQrCode(false, true)).toBe(false);
  });
});

describe('isSimplified (pos_order.js:38-40, pos_order_receipt.xml:16)', () => {
  test('no partner or a non-company partner is simplified', () => {
    expect(isSimplifiedReceipt(undefined)).toBe(true);
    expect(isSimplifiedReceipt(null)).toBe(true);
    expect(isSimplifiedReceipt(false)).toBe(true);
    expect(isSimplifiedReceipt(true)).toBe(false);
  });
});

describe('receipt template conditions (pos_order_receipt.xml:4-31)', () => {
  const base: SaReceiptTemplateInput = {
    codeSa: true,
    notLegal: false,
    isSettlement: false,
    orderState: 'paid',
    partnerIsCompany: false,
    reasonValue: false,
    dualLanguageReceipt: false,
  };

  test('without code_sa nothing is overridden', () => {
    const flags = saReceiptTemplateFlags({ ...base, codeSa: false });
    expect(flags.showQrCode).toBe(false);
    expect(flags.showTitle).toBeUndefined();
    expect(flags.showSimplifiedTitle).toBeUndefined();
    expect(flags.showOrderReason).toBe(false);
  });

  test('the QR is hidden on a non-legal document', () => {
    expect(saReceiptTemplateFlags(base).showQrCode).toBe(true);
    expect(saReceiptTemplateFlags({ ...base, notLegal: true }).showQrCode).toBe(false);
  });

  test('the full title is shown only outside draft', () => {
    expect(saReceiptTemplateFlags(base).showTitle).toBe(true);
    expect(saReceiptTemplateFlags({ ...base, orderState: 'draft' }).showTitle).toBe(false);
  });

  test('the simplified title needs a non-settlement, non-company receipt', () => {
    expect(saReceiptTemplateFlags(base).showSimplifiedTitle).toBe(true);
    expect(saReceiptTemplateFlags({ ...base, partnerIsCompany: true }).showSimplifiedTitle).toBe(
      false,
    );
    expect(saReceiptTemplateFlags({ ...base, partnerIsCompany: null }).showSimplifiedTitle).toBe(
      true,
    );
    expect(saReceiptTemplateFlags({ ...base, isSettlement: true }).showSimplifiedTitle).toBe(false);
  });

  test('the order reason is printed only when one is computed', () => {
    expect(saReceiptTemplateFlags(base).showOrderReason).toBe(false);
    expect(
      saReceiptTemplateFlags({ ...base, reasonValue: 'In case of goods or services refund' })
        .showOrderReason,
    ).toBe(true);
  });

  test('the reason label follows the dual-language flag', () => {
    expect(saReceiptTemplateFlags(base).reasonLabel).toBe('Reason:');
    expect(saReceiptTemplateFlags({ ...base, dualLanguageReceipt: true }).reasonLabel).toBe(
      'Reason / سبب إصدار الإشعار من الأسباب التالية',
    );
  });
});
