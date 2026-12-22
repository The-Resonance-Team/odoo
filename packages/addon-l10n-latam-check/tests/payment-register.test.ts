import { describe, expect, test } from 'bun:test';

import {
  computeRegisterCurrencyId,
  createPaymentValsFromWizard,
  registerPaymentError,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/wizard/account_payment_register.py.
// Odoo tests: tests/test_own_checks.py test_create_payment_without_checks_raises
// expects "Please add at least one check to create a payment with a check
// payment method.".

describe('_compute_currency_id', () => {
  test('moved checks force the first check currency', () => {
    expect(
      computeRegisterCurrencyId({
        paymentMethodCode: 'in_third_party_checks',
        moveCheckCurrencyIds: [2n, 3n],
        currentCurrencyId: 1n,
      }),
    ).toBe(2n);
  });

  test('without moved checks the current currency stays', () => {
    expect(
      computeRegisterCurrencyId({
        paymentMethodCode: 'in_third_party_checks',
        moveCheckCurrencyIds: [],
        currentCurrencyId: 1n,
      }),
    ).toBe(1n);
    expect(
      computeRegisterCurrencyId({
        paymentMethodCode: 'own_checks',
        moveCheckCurrencyIds: [2n],
        currentCurrencyId: 1n,
      }),
    ).toBe(1n);
  });
});

describe('_create_payment_vals_from_wizard', () => {
  const newCheck = {
    name: '00000001',
    issuerVat: '30714295698',
    bankAccountId: 5n,
    paymentDate: '2026-01-01',
    amount: 25,
  };

  test('non-check methods add nothing', () => {
    expect(
      createPaymentValsFromWizard({
        paymentMethodCode: 'manual',
        newChecks: [newCheck],
        moveCheckIds: [1n],
      }),
    ).toBeNull();
  });

  test('new checks become create commands', () => {
    expect(
      createPaymentValsFromWizard({
        paymentMethodCode: 'own_checks',
        newChecks: [newCheck],
        moveCheckIds: [],
      }),
    ).toEqual({ l10nLatamNewCheckIds: { create: [newCheck] } });
  });

  test('moved checks become link commands', () => {
    expect(
      createPaymentValsFromWizard({
        paymentMethodCode: 'out_third_party_checks',
        newChecks: [],
        moveCheckIds: [3n, 4n],
      }),
    ).toEqual({ l10nLatamMoveCheckIds: { link: [3n, 4n] } });
  });

  test('both collections are extended together', () => {
    expect(
      createPaymentValsFromWizard({
        paymentMethodCode: 'own_checks',
        newChecks: [newCheck],
        moveCheckIds: [3n],
      }),
    ).toEqual({
      l10nLatamNewCheckIds: { create: [newCheck] },
      l10nLatamMoveCheckIds: { link: [3n] },
    });
  });
});

describe('action_create_payments guards', () => {
  const base = {
    paymentMethodCode: 'own_checks' as string | null,
    newCheckCount: 1,
    moveCheckCount: 0,
    moveCheckCurrencyIds: [] as bigint[],
    currencyId: 1n as bigint | null,
  };

  test('a new-check method needs at least one new check', () => {
    expect(registerPaymentError({ ...base, newCheckCount: 0 })).toBe(
      'Please add at least one check to create a payment with a check payment method.',
    );
  });

  test('a move-check method needs at least one moved check', () => {
    expect(
      registerPaymentError({
        ...base,
        paymentMethodCode: 'in_third_party_checks',
        moveCheckCount: 0,
      }),
    ).toBe('Please select at least one check to create a payment with a check payment method.');
  });

  test('moved checks must share one currency, the payment currency', () => {
    const moveBase = { ...base, paymentMethodCode: 'in_third_party_checks', moveCheckCount: 1 };
    expect(registerPaymentError({ ...moveBase, moveCheckCurrencyIds: [1n] })).toBeNull();
    expect(registerPaymentError({ ...moveBase, moveCheckCurrencyIds: [2n] })).toBe(
      "You can't mix checks of different currencies in one payment, and you can't change the payment's currency if checks are already created in that currency.\nPlease create separate payments for each currency.",
    );
    expect(registerPaymentError({ ...moveBase, moveCheckCurrencyIds: [1n, 1n] })).toBe(
      "You can't mix checks of different currencies in one payment, and you can't change the payment's currency if checks are already created in that currency.\nPlease create separate payments for each currency.",
    );
  });

  test('other methods are not guarded', () => {
    expect(
      registerPaymentError({ ...base, paymentMethodCode: 'manual', newCheckCount: 0 }),
    ).toBeNull();
  });
});
