import { describe, expect, test } from 'bun:test';

import {
  ETA_DEFAULT_PAYMENT_CODE,
  ETA_PAYMENT_CODES,
  etaPaymentMethodCode,
} from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_payment_method.py:8-22
// and models/pos_order.py:322-326 (Odoo 20 @ 67611077d3ee).

describe('ETA payment codes (pos_payment_method.py:8-22)', () => {
  test('the selection matches Odoo in order and labels', () => {
    expect(ETA_PAYMENT_CODES.map((code) => code.value)).toEqual([
      'C',
      'V',
      'P',
      'CC',
      'VC',
      'VO',
      'PR',
      'GC',
      'O',
    ]);
    expect(ETA_PAYMENT_CODES[0]).toEqual({ value: 'C', label: 'Cash' });
    expect(ETA_PAYMENT_CODES[8]).toEqual({ value: 'O', label: 'Others' });
    expect(ETA_DEFAULT_PAYMENT_CODE).toBe('C');
  });
});

describe('_l10n_eg_edi_pos_get_payment_method (pos_order.py:322-326)', () => {
  test('the first payment method code wins', () => {
    expect(etaPaymentMethodCode(['GC', 'V'])).toBe('GC');
  });

  test('no payment, an unset code or an empty list fall back to Cash', () => {
    expect(etaPaymentMethodCode([])).toBe('C');
    expect(etaPaymentMethodCode([null, 'V'])).toBe('C');
    expect(etaPaymentMethodCode(['', 'V'])).toBe('C');
    expect(etaPaymentMethodCode([undefined])).toBe('C');
  });
});
