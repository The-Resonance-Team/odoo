// Odoo 20 source: odoo-old/addons/point_of_sale/models/pos_payment_method.py
// (_compute_hide_qr_code_method :154-158, _check_currency_ids :190-195,
// _constraint_journal_payment_method_type :197-204, _compute_type :205-212,
// _compute_available_payment_method_types :213-224,
// _compute_available_payment_providers :226-242, _is_write_forbidden
// :289-300, _force_payment_method_type_values :359-373,
// _check_cash_method_single_shop :406-421).
import { describe, expect, test } from 'bun:test';

import {
  checkCashMethodSingleShop,
  checkJournalPaymentMethodType,
  checkPaymentMethodCurrencyIds,
  computeAvailablePaymentMethodTypes,
  computeAvailablePaymentProviders,
  computeHideQrCodeMethod,
  computeType,
  forcePaymentMethodTypeValues,
  isWriteForbidden,
} from '../index';

describe('payment method computes (pos_payment_method.py:154-242,289-373,406-421)', () => {
  test('the type follows the journal, else pays later', () => {
    expect(computeType('cash')).toBe('cash');
    expect(computeType('bank')).toBe('bank');
    expect(computeType('sale')).toBe('pay_later');
    expect(computeType(null)).toBe('pay_later');
  });

  test('available integration types per method type', () => {
    const all = ['terminal', 'external_qr', 'cash_machine', 'none'];
    expect(computeAvailablePaymentMethodTypes('cash', all)).toEqual(['cash_machine', 'none']);
    expect(computeAvailablePaymentMethodTypes('bank', all)).toEqual([
      'terminal',
      'external_qr',
      'none',
    ]);
    expect(computeAvailablePaymentMethodTypes('pay_later', all)).toEqual([]);
  });

  test('available providers follow the selected integration', () => {
    const selections = { terminal: ['adyen'], externalQr: ['bancontact'], cashMachine: ['glory'] };
    expect(computeAvailablePaymentProviders('terminal', selections)).toEqual(['adyen']);
    expect(computeAvailablePaymentProviders('external_qr', selections)).toEqual(['bancontact']);
    expect(computeAvailablePaymentProviders('cash_machine', selections)).toEqual(['glory']);
    expect(computeAvailablePaymentProviders('none', selections)).toEqual([]);
  });

  test('the QR format choice is hidden unless a bank QR has several formats', () => {
    expect(computeHideQrCodeMethod({ paymentMethodType: 'bank', availableQrMethodCount: 2 })).toBe(
      true,
    );
    expect(
      computeHideQrCodeMethod({ paymentMethodType: 'bank_qr_code', availableQrMethodCount: 1 }),
    ).toBe(true);
    expect(
      computeHideQrCodeMethod({ paymentMethodType: 'bank_qr_code', availableQrMethodCount: 2 }),
    ).toBe(false);
  });

  test('forced values clear the fields the integration does not use', () => {
    expect(
      forcePaymentMethodTypeValues({
        values: { payment_provider: 'adyen', qr_code_method: 'sepa' },
        paymentMethodType: 'terminal',
      }),
    ).toEqual({ payment_provider: 'adyen', qr_code_method: false });
    expect(
      forcePaymentMethodTypeValues({
        values: { payment_provider: 'adyen', qr_code_method: 'sepa' },
        paymentMethodType: 'bank_qr_code',
      }),
    ).toEqual({ payment_provider: false, qr_code_method: 'sepa' });
    expect(
      forcePaymentMethodTypeValues({ values: {}, paymentMethodType: 'none', ifPresent: true }),
    ).toEqual({});
    expect(forcePaymentMethodTypeValues({ values: {}, paymentMethodType: 'none' })).toEqual({
      payment_provider: false,
      qr_code_method: false,
    });
  });

  test('an open session locks the accounting fields', () => {
    const base = {
      openSessionIds: [1],
      type: 'bank' as const,
      journalId: 2,
      outstandingAccountId: 3,
      fields: new Set(['type']),
    };
    expect(isWriteForbidden(base)).toBe(true);
    expect(isWriteForbidden({ ...base, openSessionIds: [] })).toBe(false);
    expect(isWriteForbidden({ ...base, fields: new Set(['name']) })).toBe(false);
    expect(isWriteForbidden({ ...base, journalId: null, fields: new Set(['journal_id']) })).toBe(
      false,
    );
    expect(
      isWriteForbidden({
        ...base,
        outstandingAccountId: null,
        fields: new Set(['outstanding_account_id']),
      }),
    ).toBe(false);
    expect(isWriteForbidden({ ...base, fields: new Set(['receivable_account_id']) })).toBe(true);
  });

  test('only cash and bank methods may hold several currencies', () => {
    expect(checkPaymentMethodCurrencyIds({ type: 'cash', currencyIds: [1, 2] })).toEqual({
      ok: true,
    });
    expect(checkPaymentMethodCurrencyIds({ type: 'bank', currencyIds: [1, 2] })).toEqual({
      ok: true,
    });
    expect(checkPaymentMethodCurrencyIds({ type: 'pay_later', currencyIds: [1, 2] })).toEqual({
      ok: false,
      reason: 'multiple-currencies',
    });
    expect(checkPaymentMethodCurrencyIds({ type: 'pay_later', currencyIds: [1] })).toEqual({
      ok: true,
    });
  });

  test('a cash or bank method needs the same journal type', () => {
    expect(checkJournalPaymentMethodType({ type: 'cash', journalType: 'cash' })).toEqual({
      ok: true,
    });
    expect(checkJournalPaymentMethodType({ type: 'cash', journalType: 'bank' })).toEqual({
      ok: false,
      reason: 'journal-type',
    });
    expect(checkJournalPaymentMethodType({ type: 'pay_later', journalType: 'cash' })).toEqual({
      ok: true,
    });
    expect(checkJournalPaymentMethodType({ type: 'cash', journalType: null })).toEqual({
      ok: true,
    });
  });

  test('one cash method per shop and one shop per cash method', () => {
    expect(
      checkCashMethodSingleShop({ type: 'cash', configCount: 1, configAlreadyHasCash: false }),
    ).toEqual({ ok: true });
    expect(
      checkCashMethodSingleShop({ type: 'cash', configCount: 2, configAlreadyHasCash: false }),
    ).toEqual({ ok: false, reason: 'multiple-shops' });
    expect(
      checkCashMethodSingleShop({ type: 'cash', configCount: 1, configAlreadyHasCash: true }),
    ).toEqual({ ok: false, reason: 'multiple-cash-methods' });
    expect(
      checkCashMethodSingleShop({
        type: 'bank',
        journalType: 'cash',
        configCount: 2,
        configAlreadyHasCash: false,
      }),
    ).toEqual({ ok: false, reason: 'multiple-shops' });
    expect(
      checkCashMethodSingleShop({
        type: 'bank',
        journalType: 'bank',
        configCount: 2,
        configAlreadyHasCash: true,
      }),
    ).toEqual({ ok: true });
  });
});
