import { describe, expect, test } from 'bun:test';

import {
  CUSTOM_PROVIDER_CODE,
  DEFAULT_PAYMENT_METHOD_CODES,
  SETUP_CUSTOM_MODES,
  applyCopyDataValues,
  computePartnerBankId,
  getCustomBankAccountId,
  getDefaultPaymentMethodCodes,
  getProviderDomain,
  getRemovalValues,
  isCustomProviderSetupValid,
} from '../index';

// Odoo 20 source: addons/payment_custom/models/payment_provider.py

describe('constants (const.py / __init__.py)', () => {
  test('default payment method codes are wire_transfer and pay_on_invoice', () => {
    expect([...DEFAULT_PAYMENT_METHOD_CODES].sort()).toEqual(['pay_on_invoice', 'wire_transfer']);
  });

  test('setup hooks target both custom modes', () => {
    expect(SETUP_CUSTOM_MODES).toEqual(['pay_on_invoice', 'wire_transfer']);
    expect(CUSTOM_PROVIDER_CODE).toBe('custom');
  });
});

describe('isCustomProviderSetupValid (_custom_providers_setup)', () => {
  test('accepts a non-custom provider with no custom mode', () => {
    expect(isCustomProviderSetupValid('stripe', null)).toBe(true);
    expect(isCustomProviderSetupValid('stripe', undefined)).toBe(true);
  });

  test('accepts a custom provider with a custom mode', () => {
    expect(isCustomProviderSetupValid('custom', 'wire_transfer')).toBe(true);
    expect(isCustomProviderSetupValid('custom', 'pay_on_invoice')).toBe(true);
  });

  test('rejects a non-custom provider that has a custom mode', () => {
    expect(isCustomProviderSetupValid('stripe', 'wire_transfer')).toBe(false);
  });

  test('accepts a custom provider with null mode per SQL constraint', () => {
    // SQL: custom_mode IS NULL OR (code = 'custom' AND custom_mode IS NOT NULL)
    expect(isCustomProviderSetupValid('custom', null)).toBe(true);
  });
});

describe('computePartnerBankId (_compute_partner_bank_id)', () => {
  test('returns the first bank id', () => {
    expect(computePartnerBankId([10n, 20n])).toBe(10n);
  });

  test('returns null when there is no bank', () => {
    expect(computePartnerBankId([])).toBeNull();
  });
});

describe('applyCopyDataValues (copy_data)', () => {
  test('forces is_live true when copying a wire transfer provider', () => {
    const original = [{ name: 'Wire', is_live: false }];
    const copied = applyCopyDataValues('wire_transfer', original);
    expect(copied).toEqual([{ name: 'Wire', is_live: true }]);
    expect(original[0].is_live).toBe(false);
  });

  test('leaves values unchanged for non-wire-transfer modes', () => {
    const original = [{ name: 'POI', is_live: false }];
    expect(applyCopyDataValues('pay_on_invoice', original)).toEqual([
      { name: 'POI', is_live: false },
    ]);
    expect(applyCopyDataValues(null, original)).toEqual([{ name: 'POI', is_live: false }]);
  });
});

describe('getDefaultPaymentMethodCodes (_get_default_payment_method_codes)', () => {
  test('returns addon default codes for custom modes', () => {
    expect(getDefaultPaymentMethodCodes('wire_transfer')).toBe(DEFAULT_PAYMENT_METHOD_CODES);
    expect(getDefaultPaymentMethodCodes('pay_on_invoice')).toBe(DEFAULT_PAYMENT_METHOD_CODES);
  });

  test('delegates to super for unknown/null modes', () => {
    expect(getDefaultPaymentMethodCodes('other')).toBeNull();
    expect(getDefaultPaymentMethodCodes(null)).toBeNull();
  });
});

describe('getCustomBankAccountId (_get_custom_bank_account)', () => {
  test('returns the bank id only for wire transfer', () => {
    expect(getCustomBankAccountId('wire_transfer', 7n)).toBe(7n);
    expect(getCustomBankAccountId('wire_transfer', null)).toBeNull();
  });

  test('returns null for non-wire-transfer modes', () => {
    expect(getCustomBankAccountId('pay_on_invoice', 7n)).toBeNull();
    expect(getCustomBankAccountId(null, 7n)).toBeNull();
  });
});

describe('getProviderDomain (_get_provider_domain)', () => {
  test('adds custom_mode when code is custom and mode is given', () => {
    expect(getProviderDomain([['code', '=', 'custom']], 'custom', 'wire_transfer')).toEqual([
      ['code', '=', 'custom'],
      ['custom_mode', '=', 'wire_transfer'],
    ]);
  });

  test('keeps base domain otherwise', () => {
    const base = [['code', '=', 'stripe']] as const;
    expect(getProviderDomain(base, 'stripe', 'wire_transfer')).toEqual([['code', '=', 'stripe']]);
    expect(getProviderDomain(base, 'custom', '')).toEqual([['code', '=', 'stripe']]);
    expect(getProviderDomain(base, 'custom', null)).toEqual([['code', '=', 'stripe']]);
  });
});

describe('getRemovalValues (_get_removal_values)', () => {
  test('nullifies custom_mode while preserving base values', () => {
    expect(getRemovalValues({ code: null, state: 'disabled' })).toEqual({
      code: null,
      state: 'disabled',
      custom_mode: null,
    });
  });
});
