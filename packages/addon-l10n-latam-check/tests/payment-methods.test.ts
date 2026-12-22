import { describe, expect, test } from 'bun:test';

import {
  CHECK_PAYMENT_METHOD_INFORMATION,
  LATAM_CHECK_PAYMENT_METHOD_CODES,
  MOVE_CHECK_PAYMENT_METHOD_CODES,
  NEW_CHECK_PAYMENT_METHOD_CODES,
  defaultOutboundPaymentMethodCodes,
  isLatamCheckPayment,
  latamCheckPaymentMethodCodes,
  paymentMethodInformation,
  reusablePaymentMethods,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_payment.py:53-60,
// models/account_payment_method.py:7-15, models/account_journal.py:7-22.

describe('check payment method codes (_is_latam_check_payment)', () => {
  test('the whole list keeps Odoo order', () => {
    expect(LATAM_CHECK_PAYMENT_METHOD_CODES).toEqual([
      'in_third_party_checks',
      'out_third_party_checks',
      'return_third_party_checks',
      'new_third_party_checks',
      'own_checks',
    ]);
    expect(latamCheckPaymentMethodCodes()).toEqual(LATAM_CHECK_PAYMENT_METHOD_CODES);
  });

  test('the new-check subtype is new third party checks and own checks', () => {
    expect(NEW_CHECK_PAYMENT_METHOD_CODES).toEqual(['new_third_party_checks', 'own_checks']);
    expect(latamCheckPaymentMethodCodes('new_check')).toEqual(NEW_CHECK_PAYMENT_METHOD_CODES);
  });

  test('the move-check subtype is the three existing-check methods', () => {
    expect(MOVE_CHECK_PAYMENT_METHOD_CODES).toEqual([
      'in_third_party_checks',
      'out_third_party_checks',
      'return_third_party_checks',
    ]);
    expect(latamCheckPaymentMethodCodes('move_check')).toEqual(MOVE_CHECK_PAYMENT_METHOD_CODES);
  });

  test('matches by code and subtype, and never a False code', () => {
    expect(isLatamCheckPayment('own_checks')).toBe(true);
    expect(isLatamCheckPayment('own_checks', 'new_check')).toBe(true);
    expect(isLatamCheckPayment('own_checks', 'move_check')).toBe(false);
    expect(isLatamCheckPayment('out_third_party_checks', 'move_check')).toBe(true);
    expect(isLatamCheckPayment('manual')).toBe(false);
    expect(isLatamCheckPayment(null)).toBe(false);
  });
});

describe('payment method information (_get_payment_method_information)', () => {
  test('adds the five check methods as multi methods with their journal types', () => {
    const information = paymentMethodInformation({ manual: { mode: 'multi', type: [] } });
    expect(information.manual).toEqual({ mode: 'multi', type: [] });
    expect(information.new_third_party_checks).toEqual({ mode: 'multi', type: ['cash'] });
    expect(information.in_third_party_checks).toEqual({ mode: 'multi', type: ['cash'] });
    expect(information.out_third_party_checks).toEqual({ mode: 'multi', type: ['cash'] });
    expect(information.return_third_party_checks).toEqual({ mode: 'multi', type: ['bank'] });
    expect(information.own_checks).toEqual({ mode: 'multi', type: ['bank'] });
    expect(CHECK_PAYMENT_METHOD_INFORMATION.own_checks).toEqual({ mode: 'multi', type: ['bank'] });
  });

  test('a base entry with a check code is overridden, not duplicated', () => {
    const information = paymentMethodInformation({
      own_checks: { mode: 'multi', type: ['cash'] },
    });
    expect(information.own_checks).toEqual({ mode: 'multi', type: ['bank'] });
    expect(Object.keys(information)).toHaveLength(5);
  });
});

describe('journal payment method defaults', () => {
  test('Argentina adds own checks and returned third party checks when available', () => {
    expect(
      defaultOutboundPaymentMethodCodes({
        countryCode: 'AR',
        availableCodes: ['own_checks', 'return_third_party_checks'],
        baseCodes: ['manual'],
      }),
    ).toEqual(['manual', 'own_checks', 'return_third_party_checks']);
  });

  test('Argentina only adds the available methods', () => {
    expect(
      defaultOutboundPaymentMethodCodes({
        countryCode: 'AR',
        availableCodes: ['own_checks'],
        baseCodes: ['manual'],
      }),
    ).toEqual(['manual', 'own_checks']);
  });

  test('another country keeps the base methods unchanged', () => {
    expect(
      defaultOutboundPaymentMethodCodes({
        countryCode: 'VN',
        availableCodes: ['own_checks', 'return_third_party_checks'],
        baseCodes: ['manual'],
      }),
    ).toEqual(['manual']);
  });

  test('own checks can be reused in a journal', () => {
    expect(reusablePaymentMethods(['manual'])).toEqual(['manual', 'own_checks']);
    expect(reusablePaymentMethods(['manual', 'own_checks'])).toEqual(['manual', 'own_checks']);
  });
});
