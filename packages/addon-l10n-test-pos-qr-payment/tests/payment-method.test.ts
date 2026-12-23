import { describe, expect, test } from 'bun:test';

import {
  checkPosPaymentMethod,
  defaultQrValue,
  posQrCodeValue,
  posQrMethod,
  posQrPaymentMethodValues,
  POS_QR_SCENARIOS,
  type PosQrCodeValueRequest,
} from '@odoo/addon-l10n-test-pos-qr-payment';

// Ported from odoo-old/addons/point_of_sale/models/pos_payment_method.py and
// odoo-old/addons/l10n_test_pos_qr_payment/tests/test_pos_qr_payment.py
// (Odoo 20 @ 67611077d3ee).

/** Top-level TLV fields of an EMVCo payload, for structural assertions. */
function tlv(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let offset = 0;
  while (offset < payload.length) {
    const tag = payload.slice(offset, offset + 2);
    const length = Number(payload.slice(offset + 2, offset + 4));
    fields.set(tag, payload.slice(offset + 4, offset + 4 + length));
    offset += 4 + length;
  }
  return fields;
}

function request(id: string): PosQrCodeValueRequest {
  const scenario = POS_QR_SCENARIOS.find((candidate) => candidate.id === id);
  if (!scenario) throw new Error(`no scenario ${id}`);
  return scenario.request;
}

describe('POS QR payment method values (test_pos_qr_payment.py setUpClass)', () => {
  test('each localization selects its QR method', () => {
    expect(posQrMethod('BE')).toBe('sct_qr'); // :30
    expect(posQrMethod('CH')).toBe('ch_qr'); // :95
    expect(posQrMethod('HK')).toBe('emv_qr'); // :158
    expect(posQrMethod('BR')).toBe('emv_qr'); // :233
  });

  test('the created method is a bank QR method named QR Code', () => {
    expect(posQrPaymentMethodValues('HK')).toEqual({
      name: 'QR Code',
      paymentMethodType: 'bank_qr_code',
      qrCodeMethod: 'emv_qr',
      type: 'bank',
    });
  });
});

describe('_check_payment_method (pos_payment_method.py:388-399)', () => {
  const base = {
    paymentMethodType: 'bank_qr_code',
    qrCodeMethod: 'emv_qr',
    journalType: 'bank',
    journalHasBankAccount: true,
    eligibilityError: null,
  };

  test('another method type is not checked', () => {
    expect(checkPosPaymentMethod({ ...base, paymentMethodType: 'cash' })).toBeNull();
  });

  test('the journal must be a bank journal with a bank account', () => {
    const message =
      'At least one bank account must be defined on the journal to allow registering QR code payments with Bank apps.';
    expect(checkPosPaymentMethod({ ...base, journalType: 'cash' })).toBe(message);
    expect(checkPosPaymentMethod({ ...base, journalHasBankAccount: false })).toBe(message);
  });

  test('a QR method is required', () => {
    expect(checkPosPaymentMethod({ ...base, qrCodeMethod: null })).toBe(
      'You must select a QR-code method to generate QR-codes for this payment method.',
    );
  });

  test('the bank eligibility error is returned last', () => {
    expect(checkPosPaymentMethod({ ...base, eligibilityError: 'bad account' })).toBe('bad account');
  });
});

describe('get_qr_code_value (pos_payment_method.py:442-458)', () => {
  test('a method that is not a configured bank QR method is refused', () => {
    const message = 'This payment method is not configured to generate QR codes.';
    const result = posQrCodeValue({
      ...request('test_02_pos_order_with_emv_qr_payment'),
      paymentMethodType: 'cash',
    });
    expect(result).toEqual({ ok: false, qrMethod: 'emv_qr', error: message, userMessage: message });
    expect(
      posQrCodeValue({ ...request('test_02_pos_order_with_emv_qr_payment'), qrCodeMethod: null })
        .ok,
    ).toBe(false);
  });

  test('the HK FPS value is the raw EMV payload the bank app expects', () => {
    const result = posQrCodeValue(request('test_03_pos_emv_qr_payment_value'));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(
        '00020101021226330012hk.com.hkicl0313+852-6789123452040000530334454034.85802HK5914company_1_data6002HK62150511Order 000426304EBF2',
      );
    }
  });
});

describe('_compute_qr (pos_payment_method.py:424-435)', () => {
  test('the default QR has no amount, communication or debtor', () => {
    const value = defaultQrValue(request('test_02_pos_order_with_emv_qr_payment'));
    expect(value).not.toBeNull();
    const fields = tlv(value ?? '');
    expect(fields.get('00')).toBe('01');
    expect(fields.get('26')).toBe('0012hk.com.hkicl0313+852-67891234');
    expect(fields.has('54')).toBe(false);
    expect(fields.has('62')).toBe(false);
    expect(fields.get('58')).toBe('HK');
  });

  test('a UserError during generation gives no default QR', () => {
    expect(defaultQrValue(request('test_01_pos_order_with_fps_qr_payment_fail'))).toBeNull();
    expect(defaultQrValue(request('test_01_pos_order_with_swiss_qr_payment_fail'))).toBeNull();
    expect(defaultQrValue(request('test_01_pos_order_with_pix_qr_payment_fail'))).toBeNull();
  });

  test('a valid method still gets a default QR', () => {
    expect(defaultQrValue(request('test_02_pos_order_with_sepa_qr_payment'))).toContain('EUR0.00');
  });
});
