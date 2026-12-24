import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PAYMENT_METHOD_CODES,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  PROVIDER_KEY_FIELDS,
  PROVIDER_ON_DELETE,
  PROVIDER_SELECTION,
  SUPPORTED_CURRENCIES,
  TOKEN_FIELDS,
} from '../index';

// Odoo 20 source: odoo-old/addons/payment_flutterwave/const.py.
describe('constants', () => {
  test('the Flutterwave currency list is complete and ordered as in const.py', () => {
    expect(SUPPORTED_CURRENCIES).toEqual([
      'GBP',
      'CAD',
      'XAF',
      'CLP',
      'COP',
      'EGP',
      'EUR',
      'GHS',
      'GNF',
      'KES',
      'MWK',
      'MAD',
      'NGN',
      'RWF',
      'SLL',
      'STD',
      'ZAR',
      'TZS',
      'UGX',
      'USD',
      'XOF',
      'ZMW',
    ]);
  });

  test('the default primary payment method is card', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES]).toEqual(['card']);
  });

  test('only bank transfers are renamed for the API', () => {
    expect(PAYMENT_METHODS_MAPPING).toEqual({ bank_transfer: 'banktransfer' });
  });

  test('Flutterwave statuses are bucketed like const.py', () => {
    expect(PAYMENT_STATUS_MAPPING).toEqual({
      pending: ['pending', 'pending auth'],
      done: ['successful'],
      cancel: ['cancelled'],
      error: ['failed'],
    });
  });

  test('the provider selection and ondelete map match payment_provider.py', () => {
    expect(PROVIDER_CODE).toBe('flutterwave');
    expect(PROVIDER_SELECTION).toEqual({ flutterwave: 'Flutterwave' });
    expect(PROVIDER_ON_DELETE).toEqual({ flutterwave: 'set default' });
  });
});

// Odoo 20 source: payment_provider.py:20-36, payment_token.py:9-11.
describe('field metadata', () => {
  test('the three provider keys are required, not copied, and secrets are admin-only', () => {
    expect(PROVIDER_KEY_FIELDS.map((field) => field.name)).toEqual([
      'flutterwave_public_key',
      'flutterwave_secret_key',
      'flutterwave_webhook_secret',
    ]);
    for (const field of PROVIDER_KEY_FIELDS) {
      expect(field.requiredIfProvider).toBe(true);
      expect(field.copy).toBe(false);
    }
    expect(PROVIDER_KEY_FIELDS[0].groups).toEqual([]);
    expect(PROVIDER_KEY_FIELDS[1].groups).toEqual(['base.group_system']);
    expect(PROVIDER_KEY_FIELDS[2].groups).toEqual(['base.group_system']);
  });

  test('the token extension is one readonly email field', () => {
    expect(TOKEN_FIELDS).toEqual([
      {
        name: 'flutterwave_customer_email',
        isReadonly: true,
        help: 'The email of the customer at the time the token was created.',
      },
    ]);
  });
});
