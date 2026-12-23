import { describe, expect, test } from 'bun:test';

import {
  allowedSelfOrderActions,
  isKioskQris,
  posDataFields,
  selfOrderPaymentDomain,
  type PosDomain,
} from '@odoo/addon-l10n-id-pos-self-order-qris';

// Ported from models/pos_payment_method.py:22-47 and
// static/src/payment/payment_qris.js:9-14 (Odoo 20 @ 67611077d3ee).
describe('isKioskQris', () => {
  test('a bank QR code paid with id_qr is the kiosk QRIS method', () => {
    expect(isKioskQris({ paymentMethodType: 'bank_qr_code', qrCodeMethod: 'id_qr' })).toBe(true);
  });

  test('another payment method type is not', () => {
    expect(isKioskQris({ paymentMethodType: 'cash', qrCodeMethod: 'id_qr' })).toBe(false);
  });

  test('another QR method is not', () => {
    expect(isKioskQris({ paymentMethodType: 'bank_qr_code', qrCodeMethod: 'sct_qr' })).toBe(false);
  });

  test('missing fields and a missing method are not', () => {
    expect(isKioskQris({ paymentMethodType: 'bank_qr_code', qrCodeMethod: null })).toBe(false);
    expect(isKioskQris({ paymentMethodType: null, qrCodeMethod: 'id_qr' })).toBe(false);
    expect(isKioskQris(null)).toBe(false);
    expect(isKioskQris(undefined)).toBe(false);
  });
});

describe('posDataFields', () => {
  test('appends qr_code_method after the base fields', () => {
    expect(posDataFields(['id', 'name'])).toEqual(['id', 'name', 'qr_code_method']);
  });

  test('returns a new list and leaves the base untouched', () => {
    const base = ['id'];
    const fields = posDataFields(base);
    expect(fields).toEqual(['id', 'qr_code_method']);
    expect(base).toEqual(['id']);
  });

  test('an empty base gives only the new field', () => {
    expect(posDataFields([])).toEqual(['qr_code_method']);
  });
});

describe('allowedSelfOrderActions', () => {
  test('appends both kiosk actions in Odoo order', () => {
    expect(allowedSelfOrderActions(['pay'])).toEqual([
      'pay',
      'kiosk_qr_create_payment',
      'kiosk_qr_poll_payment',
    ]);
  });

  test('does not mutate the base list', () => {
    const base = ['pay'];
    allowedSelfOrderActions(base);
    expect(base).toEqual(['pay']);
  });
});

describe('selfOrderPaymentDomain', () => {
  const base: PosDomain = {
    type: 'or',
    children: [
      { type: 'leaf', field: 'payment_method_type', operator: '=', value: 'cash' },
      { type: 'leaf', field: 'payment_provider_id', operator: '!=', value: false },
    ],
  };

  test('outside kiosk mode the base domain is returned untouched', () => {
    for (const mode of ['self', null, undefined, 'KIOSK']) {
      expect(
        selfOrderPaymentDomain({ baseDomain: base, selfOrderingMode: mode, paymentMethodIds: [3] }),
      ).toBe(base);
    }
  });

  test('kiosk mode ORs the config QRIS methods into the base domain', () => {
    expect(
      selfOrderPaymentDomain({
        baseDomain: base,
        selfOrderingMode: 'kiosk',
        paymentMethodIds: [3, 4],
      }),
    ).toEqual({
      type: 'or',
      children: [
        {
          type: 'and',
          children: [
            { type: 'leaf', field: 'id', operator: 'in', value: [3, 4] },
            { type: 'leaf', field: 'payment_method_type', operator: '=', value: 'bank_qr_code' },
            { type: 'leaf', field: 'qr_code_method', operator: '=', value: 'id_qr' },
          ],
        },
        base,
      ],
    });
  });
});
