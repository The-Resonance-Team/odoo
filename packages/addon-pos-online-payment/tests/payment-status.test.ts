import { describe, expect, test } from 'bun:test';

import {
  paymentStatusTemplateXmlid,
  POS_PAYMENT_STATUS_TEMPLATE,
  updatePaymentStatusValues,
} from '@odoo/addon-pos-online-payment';

// Source: odoo-old/addons/pos_online_payment/controllers/payment_status.py
// (Odoo 20 @ 67611077d3ee).
describe('get_payment_status_template_xmlid (payment_status.py:8-11)', () => {
  test('a POS order transaction uses the POS template, otherwise the base one', () => {
    expect(paymentStatusTemplateXmlid(42)).toBe(POS_PAYMENT_STATUS_TEMPLATE);
    expect(paymentStatusTemplateXmlid(null)).toBeNull();
    expect(paymentStatusTemplateXmlid(0)).toBeNull();
  });
});

describe('_update_payment_status_values (payment_status.py:22-28)', () => {
  test('adds the POS keys to the base values', () => {
    expect(
      updatePaymentStatusValues(
        { state: 'done', provider: 'Demo' },
        {
          trackingNumber: 'TRACK-1',
          isRestaurant: true,
          posLogo: 'data:image/png;base64,AA==',
          companyName: 'Company',
        },
      ),
    ).toEqual({
      state: 'done',
      provider: 'Demo',
      pos_tracking_number: 'TRACK-1',
      pos_is_restaurant: true,
      pos_logo: 'data:image/png;base64,AA==',
      pos_company_name: 'Company',
    });
  });

  test('a missing logo stays false', () => {
    expect(
      updatePaymentStatusValues(
        {},
        {
          trackingNumber: null,
          isRestaurant: false,
          posLogo: false,
          companyName: 'Company',
        },
      ).pos_logo,
    ).toBe(false);
  });
});
