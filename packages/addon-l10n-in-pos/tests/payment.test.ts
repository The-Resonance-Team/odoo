import { describe, expect, test } from 'bun:test';

import {
  availableQrMethods,
  qrCodeGenerationParams,
  upiQrCodeValue,
} from '@odoo/addon-l10n-in-pos';

describe('availableQrMethods (res_partner_bank.py:10-14)', () => {
  const base = [{ code: 'emv_qr', label: 'EMV QR', sequence: 1 }];

  test('India appends UPI with sequence 10', () => {
    expect(availableQrMethods(base, 'IN')).toEqual([
      { code: 'emv_qr', label: 'EMV QR', sequence: 1 },
      { code: 'upi', label: 'UPI', sequence: 10 },
    ]);
  });

  test('another country keeps the base list', () => {
    expect(availableQrMethods(base, 'VN')).toBe(base);
    expect(availableQrMethods(base, null)).toBe(base);
  });
});

describe('qrCodeGenerationParams (res_partner_bank.py:16-20)', () => {
  test('UPI is handled with no parameters, other methods are delegated', () => {
    expect(qrCodeGenerationParams('upi')).toEqual({ handled: true });
    expect(qrCodeGenerationParams('emv_qr')).toEqual({ handled: false });
    expect(qrCodeGenerationParams('sepa_qr')).toEqual({ handled: false });
  });
});

describe('upiQrCodeValue (pos_payment_method.py:40-46)', () => {
  const input = {
    paymentMethodType: 'bank_qr_code',
    qrCodeMethod: 'upi',
    upiIdentifier: 'test@upi',
    paymentMethodName: 'UPI',
    amount: 630,
    journalCurrencyName: null,
    companyCurrencyName: 'INR',
  };

  test('builds the UPI payload with the company currency fallback', () => {
    expect(upiQrCodeValue(input)).toEqual({
      value: 'upi://pay?pa=test@upi&am=630.0&cu=INR',
    });
  });

  test('the journal currency wins over the company currency', () => {
    expect(upiQrCodeValue({ ...input, journalCurrencyName: 'USD' })).toEqual({
      value: 'upi://pay?pa=test@upi&am=630.0&cu=USD',
    });
  });

  test('the amount keeps Python float formatting', () => {
    const result = upiQrCodeValue({ ...input, amount: 100.5 });
    expect(result).toEqual({ value: 'upi://pay?pa=test@upi&am=100.5&cu=INR' });
    expect(upiQrCodeValue({ ...input, amount: 0 })).toEqual({
      value: 'upi://pay?pa=test@upi&am=0.0&cu=INR',
    });
  });

  test("a missing UPI id is Odoo's UserError message", () => {
    expect(upiQrCodeValue({ ...input, upiIdentifier: null })).toEqual({
      error: "Please set a UPI ID for the payment method 'UPI'.",
    });
    expect(upiQrCodeValue({ ...input, upiIdentifier: '' })).toEqual({
      error: "Please set a UPI ID for the payment method 'UPI'.",
    });
  });

  test('another payment method or QR method delegates to the base method', () => {
    expect(upiQrCodeValue({ ...input, paymentMethodType: 'cash' })).toBeNull();
    expect(upiQrCodeValue({ ...input, qrCodeMethod: 'emv_qr' })).toBeNull();
  });
});
