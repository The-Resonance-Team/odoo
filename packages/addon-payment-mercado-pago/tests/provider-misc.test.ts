import { describe, expect, test } from 'bun:test';

import {
  inlineFormValues,
  PAYMENT_PROVIDER_FIELDS,
  PAYMENT_TOKEN_FIELDS,
  partitionProvidersForValidation,
  PROVIDER_CODE_SELECTION,
  SUPPORTED_COUNTRIES,
  supportsTokenization,
  VALIDATION_NOT_SUPPORTED_REASON,
} from '@odoo/addon-payment-mercado-pago';

// payment_provider.py (Odoo 20 @ 67611077d3ee): the remaining pure decisions.
describe('_find_available_providers (:201-218)', () => {
  test('validation removes Mercado Pago providers', () => {
    const providers = [
      { code: 'mercado_pago', id: 1 },
      { code: 'stripe', id: 2 },
      { code: 'mercado_pago', id: 3 },
    ];
    const { kept, removed } = partitionProvidersForValidation(providers);
    expect(kept).toEqual([{ code: 'stripe', id: 2 }]);
    expect(removed).toEqual([
      { code: 'mercado_pago', id: 1 },
      { code: 'mercado_pago', id: 3 },
    ]);
    expect(VALIDATION_NOT_SUPPORTED_REASON).toBe('validation_not_supported');
  });

  test('an empty set stays empty', () => {
    expect(partitionProvidersForValidation([])).toEqual({ kept: [], removed: [] });
  });
});

describe('_mercado_pago_get_inline_form_values (:220-237)', () => {
  test('serializes email, public key and locale', () => {
    const json = inlineFormValues({ email: 'a@b.c', publicKey: 'pk', locale: 'es-MX' });
    expect(JSON.parse(json)).toEqual({ email: 'a@b.c', public_key: 'pk', locale: 'es-MX' });
    expect(JSON.parse(inlineFormValues({ email: null, publicKey: null, locale: 'en-US' }))).toEqual(
      {
        email: null,
        public_key: null,
        locale: 'en-US',
      },
    );
  });
});

describe('_compute_feature_support_fields (:54-57)', () => {
  test('Mercado Pago supports tokenization', () => {
    expect(supportsTokenization('mercado_pago')).toBe(true);
    expect(supportsTokenization('stripe')).toBe(false);
  });
});

describe('field lists (payment_provider.py:24-50, payment_token.py:6-10)', () => {
  test('the code selection entry', () => {
    expect(PROVIDER_CODE_SELECTION).toEqual({
      value: 'mercado_pago',
      label: 'Mercado Pago',
      ondelete: 'set default',
    });
  });

  test('the provider fields', () => {
    expect(PAYMENT_PROVIDER_FIELDS.map((field) => field.name)).toEqual([
      'mercado_pago_account_country_id',
      'mercado_pago_access_token',
      'mercado_pago_access_token_expiry',
      'mercado_pago_refresh_token',
      'mercado_pago_public_key',
    ]);
    const [accountCountry, ...credentials] = PAYMENT_PROVIDER_FIELDS;
    expect(accountCountry).toMatchObject({
      type: 'many2one',
      comodel: 'res.country',
      inverse: '_inverse_mercado_pago_account_country_id',
      requiredIfProvider: 'mercado_pago',
      copy: false,
    });
    expect(accountCountry.domain).toEqual([['code', 'in', SUPPORTED_COUNTRIES]]);
    for (const field of credentials) {
      expect(field.copy).toBe(false);
      expect(field.groups).toBe('base.group_system');
    }
  });

  test('the token field', () => {
    expect(PAYMENT_TOKEN_FIELDS).toEqual([
      { name: 'mercado_pago_customer_id', type: 'char', readonly: true },
    ]);
  });
});
