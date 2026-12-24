import { describe, expect, test } from 'bun:test';

import {
  RETURN_URL,
  WEBHOOK_URL,
  computeSignature,
  normalizeResponse,
} from '@odoo/addon-payment-paymob';

// Fixtures and expectations from
// odoo-old/addons/payment_paymob/tests/common.py and test_processing_flows.py
// (Odoo 20 @ 67611077d3ee).

const HMAC_KEY = 'dummy_hmac';
const HMAC_SIGNATURE =
  '51860052ecc6d9f08ac30a549359019e2eee837913b5673094c242c817ddf57c055ba5e3e9c0894b1171e62c2d37cd55ff98a46a0e28e1ccf2e4a907e6683aa5';
const REFERENCE = 'INVTEST/0001';

const REDIRECTION_DATA = {
  amount_cents: '111111',
  created_at: '2025-04-01T17:29:16.967925',
  currency: 'EGP',
  error_occured: 'false',
  has_parent_transaction: 'false',
  id: 'dummy_id',
  integration_id: '1234',
  is_3d_secure: 'true',
  is_auth: 'false',
  is_capture: 'false',
  is_refunded: 'false',
  is_standalone_payment: 'true',
  is_voided: 'false',
  order: '123',
  owner: '12',
  pending: 'false',
  'source_data.pan': '1111',
  'source_data.sub_type': 'Visa',
  'source_data.type': 'card',
  success: 'true',
  'data.message': 'Approved',
  hmac: HMAC_SIGNATURE,
  merchant_order_id: REFERENCE,
};

const WEBHOOK_OBJECT = {
  amount_cents: 111111,
  created_at: '2025-04-01T17:29:16.967925',
  currency: 'EGP',
  error_occured: false,
  has_parent_transaction: false,
  id: 'dummy_id',
  integration_id: 1234,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_hidden: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: '123', merchant_order_id: REFERENCE },
  owner: 12,
  pending: false,
  source_data: { pan: '1111', sub_type: 'Visa', type: 'card' },
  success: true,
  data: { message: 'Approved' },
};

describe('controller URLs (main.py:21-22)', () => {
  test('the routes', () => {
    expect(RETURN_URL).toBe('/payment/paymob/return');
    expect(WEBHOOK_URL).toBe('/payment/paymob/webhook');
  });
});

describe('_normalize_response (main.py:70-100)', () => {
  test('webhook JSON and redirect strings normalize to the same shape', () => {
    expect(normalizeResponse(WEBHOOK_OBJECT, HMAC_SIGNATURE)).toEqual(REDIRECTION_DATA);
  });

  test('booleans become lowercase JSON, numbers strings and missing fields "false"', () => {
    const normalized = normalizeResponse({
      success: true,
      pending: false,
      integration_id: 42,
      order: { id: 7 },
      data: { message: 'ok' },
      source_data: {},
    });
    expect(normalized.success).toBe('true');
    expect(normalized.pending).toBe('false');
    expect(normalized.integration_id).toBe('42');
    expect(normalized.amount_cents).toBe('false');
    expect(normalized.order).toBe('7');
  });

  test('a present null is Python "None"', () => {
    expect(normalizeResponse({ currency: null }).currency).toBe('None');
  });
});

describe('_compute_signature (main.py:102-120)', () => {
  test('the Odoo test vector', () => {
    expect(computeSignature(REDIRECTION_DATA, HMAC_KEY)).toBe(HMAC_SIGNATURE);
  });

  test('missing fields sign as "false"', () => {
    expect(computeSignature({}, HMAC_KEY)).toBe(computeSignature({ success: null }, HMAC_KEY));
  });
});
