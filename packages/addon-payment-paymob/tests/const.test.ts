import { describe, expect, test } from 'bun:test';

import {
  API_MAPPING,
  CURRENCY_MAPPING,
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMOB_COUNTRY_CODES,
  SIGNATURE_FIELDS,
  VISA_CURRENCY_DECIMALS,
} from '@odoo/addon-payment-paymob';

// Values asserted from odoo-old/addons/payment_paymob/const.py (Odoo 20 @
// 67611077d3ee).

describe('const.py', () => {
  test('currency mapping covers the four supported countries', () => {
    expect(CURRENCY_MAPPING).toEqual({ AE: 'AED', EG: 'EGP', OM: 'OMR', SA: 'SAR' });
  });

  test('API prefixes are per country', () => {
    expect(API_MAPPING).toEqual({ AE: 'uae', EG: 'accept', OM: 'oman', SA: 'ksa' });
    expect(PAYMOB_COUNTRY_CODES).toEqual(['AE', 'EG', 'OM', 'SA']);
  });

  test('Visa currency decimals only override OMR', () => {
    expect(VISA_CURRENCY_DECIMALS).toEqual({ OMR: 2 });
  });

  test('gateway type mapping', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({
      VPC: 'card',
      MIGS: 'card',
      UIG: 'mobile_wallet_eg',
      CAGG: 'kiosk',
      HALAN: 'halan',
      SYMPL: 'sympl',
      VALU: 'valu',
      AMANV3: 'aman',
      SOUHOOLAV3: 'souhoola',
      CONTACT: 'contact',
      PREMIUM6: 'premium_card',
      FORSA: 'forsa',
      TABBY: 'tabby',
      TAMARA: 'tamara',
      STCPAY: 'stcpay',
      OMANNET: 'omannet',
    });
  });

  test('the default primary payment method is card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('signature fields keep const.py order', () => {
    expect([...SIGNATURE_FIELDS]).toEqual([
      'amount_cents',
      'created_at',
      'currency',
      'error_occured',
      'has_parent_transaction',
      'id',
      'integration_id',
      'is_3d_secure',
      'is_auth',
      'is_capture',
      'is_refunded',
      'is_standalone_payment',
      'is_voided',
      'order',
      'owner',
      'pending',
      'source_data.pan',
      'source_data.sub_type',
      'source_data.type',
      'success',
    ]);
  });
});
