import { describe, expect, test } from 'bun:test';

import {
  POS_QR_SCENARIOS,
  posQrCodeValue,
  posQrMethod,
} from '@odoo/addon-l10n-test-pos-qr-payment';

// Every scenario transcribes one Odoo test method of
// odoo-old/addons/l10n_test_pos_qr_payment/tests/test_pos_qr_payment.py
// (Odoo 20 @ 67611077d3ee): the failure tour runs before the test fixes the
// missing field, the success tour after. The tour dialogs are not ported; the
// expected outcome and the one asserted payload are.

describe('l10n_test_pos_qr_payment scenarios', () => {
  test('the nine Odoo test methods are transcribed in source order', () => {
    expect(POS_QR_SCENARIOS.map((item) => item.id)).toEqual([
      'test_01_pos_order_with_sepa_qr_payment_fail',
      'test_02_pos_order_with_sepa_qr_payment',
      'test_01_pos_order_with_swiss_qr_payment_fail',
      'test_02_pos_order_with_swiss_qr_payment',
      'test_01_pos_order_with_fps_qr_payment_fail',
      'test_02_pos_order_with_emv_qr_payment',
      'test_03_pos_emv_qr_payment_value',
      'test_01_pos_order_with_pix_qr_payment_fail',
      'test_02_pos_order_with_pix_qr_payment',
    ]);
  });

  test('each scenario uses the payment method of its localization', () => {
    for (const item of POS_QR_SCENARIOS) {
      expect(item.request.paymentMethodType).toBe('bank_qr_code');
      expect(item.request.qrCodeMethod).toBe(posQrMethod(item.country));
    }
  });

  for (const item of POS_QR_SCENARIOS) {
    test(item.id, () => {
      const result = posQrCodeValue(item.request);
      if (item.expected === 'success') {
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.userMessage);
        if (item.expectedValue !== undefined) {
          expect(result.value).toBe(item.expectedValue);
        }
      } else {
        expect(result.ok).toBe(false);
        if (result.ok) throw new Error('expected a QR generation failure');
        if (item.expectedError !== undefined) {
          expect(result.error).toContain(item.expectedError);
          expect(result.userMessage).toContain(item.expectedError);
        }
      }
    });
  }
});
