import { describe, expect, test } from 'bun:test';

import {
  computeOnchangePaymentTokenId,
  computePaymentSuitableTokenSearch,
  computeRegisterPaymentTokenId,
  computeRegisterSuitableTokenSearch,
  computeUseElectronicPaymentMethod,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_payment/models/account_payment.py
// and wizards/account_payment_register.py.

const providerCodes = ['stripe', 'paypal'];

describe('computeUseElectronicPaymentMethod (account_payment.py:86-92)', () => {
  test('the method code is one of the provider codes', () => {
    expect(computeUseElectronicPaymentMethod('stripe', providerCodes)).toBe(true);
    expect(computeUseElectronicPaymentMethod('manual', providerCodes)).toBe(false);
    expect(computeUseElectronicPaymentMethod(null, providerCodes)).toBe(false);
  });
});

describe('computePaymentSuitableTokenSearch (account_payment.py:73-84)', () => {
  test('an electronic method filters company, manual capture, partner and provider', () => {
    expect(
      computePaymentSuitableTokenSearch({
        useElectronicPaymentMethod: true,
        companyId: 1n,
        commercialPartnerId: 2n,
        providerId: 3n,
      }),
    ).toEqual({
      search: true,
      companyId: 1n,
      captureManually: false,
      partnerId: 2n,
      providerId: 3n,
    });
  });

  test('an empty partner is still an equality on False', () => {
    expect(
      computePaymentSuitableTokenSearch({
        useElectronicPaymentMethod: true,
        companyId: 1n,
        commercialPartnerId: null,
        providerId: null,
      }),
    ).toMatchObject({ partnerId: null, providerId: null });
  });

  test('a non-electronic method clears the field', () => {
    expect(
      computePaymentSuitableTokenSearch({
        useElectronicPaymentMethod: false,
        companyId: 1n,
        commercialPartnerId: 2n,
        providerId: 3n,
      }),
    ).toEqual({ search: false });
  });
});

describe('computeOnchangePaymentTokenId (account_payment.py:116-130)', () => {
  const base = {
    hasElectronicCode: true,
    commercialPartnerId: 2n,
    journalId: 3n,
    matchingTokenId: 4n,
  };

  test('with an electronic code, partner and journal the first match is kept', () => {
    expect(computeOnchangePaymentTokenId(base)).toBe(4n);
  });

  test('any missing prerequisite clears the token', () => {
    expect(computeOnchangePaymentTokenId({ ...base, hasElectronicCode: false })).toBeNull();
    expect(computeOnchangePaymentTokenId({ ...base, commercialPartnerId: null })).toBeNull();
    expect(computeOnchangePaymentTokenId({ ...base, journalId: null })).toBeNull();
  });
});

describe('computeRegisterSuitableTokenSearch (account_payment_register.py:34-56)', () => {
  const base = {
    canEditWizard: true,
    useElectronicPaymentMethod: true,
    providerId: 3n,
    providerCaptureManually: false,
    commercialPartnerId: 1n,
    batchMovePartnerIds: [2n],
    companyId: 9n,
  };

  test('searches the commercial partner and the single batch move partner', () => {
    expect(computeRegisterSuitableTokenSearch(base)).toEqual({
      search: true,
      companyId: 9n,
      partnerIds: [1n, 2n],
      providerId: 3n,
    });
  });

  test('several batch partners only keep the commercial partner', () => {
    expect(
      computeRegisterSuitableTokenSearch({ ...base, batchMovePartnerIds: [2n, 5n] }).partnerIds,
    ).toEqual([1n]);
  });

  test('an empty commercial partner keeps the single batch partner', () => {
    expect(
      computeRegisterSuitableTokenSearch({ ...base, commercialPartnerId: null }).partnerIds,
    ).toEqual([2n]);
  });

  test('the same partner is not duplicated', () => {
    expect(
      computeRegisterSuitableTokenSearch({ ...base, batchMovePartnerIds: [1n] }).partnerIds,
    ).toEqual([1n]);
  });

  test('the conditions must all hold', () => {
    expect(computeRegisterSuitableTokenSearch({ ...base, canEditWizard: false })).toEqual({
      search: false,
    });
    expect(computeRegisterSuitableTokenSearch({ ...base, providerCaptureManually: true })).toEqual({
      search: false,
    });
    expect(computeRegisterSuitableTokenSearch({ ...base, providerId: null })).toEqual({
      search: false,
    });
    expect(
      computeRegisterSuitableTokenSearch({ ...base, useElectronicPaymentMethod: false }),
    ).toEqual({ search: false });
  });
});

describe('computeRegisterPaymentTokenId (account_payment_register.py:66-79)', () => {
  const base = {
    hasPaymentMethodLine: true,
    paymentMethodLineCode: 'stripe',
    providerCodes,
    currentTokenId: 1n,
    suitableTokenIds: [1n, 2n],
  };

  test('a non-provider line clears the token', () => {
    expect(computeRegisterPaymentTokenId({ ...base, paymentMethodLineCode: 'manual' })).toBeNull();
  });

  test('a still suitable token is kept, else the first suitable one', () => {
    expect(computeRegisterPaymentTokenId(base)).toBe(1n);
    expect(computeRegisterPaymentTokenId({ ...base, currentTokenId: 3n })).toBe(1n);
    expect(computeRegisterPaymentTokenId({ ...base, suitableTokenIds: [] })).toBeNull();
  });

  test('without a method line the current token can still be kept', () => {
    expect(
      computeRegisterPaymentTokenId({
        ...base,
        hasPaymentMethodLine: false,
        paymentMethodLineCode: null,
      }),
    ).toBe(1n);
  });
});
