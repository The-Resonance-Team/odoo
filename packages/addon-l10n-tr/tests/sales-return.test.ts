import { describe, expect, test } from 'bun:test';

import {
  copiedLineReturnAccount,
  journalReturnAccount,
  productSalesReturnAccount,
  refundLineAccountOverride,
} from '../index';

describe('l10n_tr sales return account decisions', () => {
  test('a journal keeps an existing account, else TR sales gets tr610', () => {
    expect(
      journalReturnAccount({
        currentReturnAccountId: 9n,
        countryCode: 'TR',
        journalType: 'sale',
        returnAccountId: 610n,
      }),
    ).toBe(9n);
    expect(
      journalReturnAccount({
        currentReturnAccountId: null,
        countryCode: 'TR',
        journalType: 'sale',
        returnAccountId: 610n,
      }),
    ).toBe(610n);
    expect(
      journalReturnAccount({
        currentReturnAccountId: null,
        countryCode: 'TR',
        journalType: 'purchase',
        returnAccountId: 610n,
      }),
    ).toBeNull();
    expect(
      journalReturnAccount({
        currentReturnAccountId: null,
        countryCode: 'US',
        journalType: 'sale',
        returnAccountId: 610n,
      }),
    ).toBeNull();
    expect(
      journalReturnAccount({
        currentReturnAccountId: null,
        countryCode: 'TR',
        journalType: 'sale',
        returnAccountId: null,
      }),
    ).toBeNull();
  });

  test('a refund product line prefers the product account over the journal one', () => {
    const base = {
      companyCountryCode: 'TR',
      moveType: 'out_refund',
      displayType: 'product',
      productReturnAccountId: 610n,
      journalReturnAccountId: 611n,
    };
    expect(refundLineAccountOverride(base)).toBe(610n);
    expect(refundLineAccountOverride({ ...base, productReturnAccountId: null })).toBe(611n);
    expect(
      refundLineAccountOverride({
        ...base,
        productReturnAccountId: null,
        journalReturnAccountId: null,
      }),
    ).toBeNull();
    expect(refundLineAccountOverride({ ...base, companyCountryCode: 'US' })).toBeNull();
    expect(refundLineAccountOverride({ ...base, moveType: 'out_invoice' })).toBeNull();
    expect(refundLineAccountOverride({ ...base, displayType: 'line_section' })).toBeNull();
  });

  test('copying a reversed invoice sets the journal return account', () => {
    const base = {
      context: { move_reverse_cancel: false },
      companyCountryCode: 'TR',
      moveType: 'out_invoice',
      displayType: 'product',
      journalReturnAccountId: 611n,
    };
    expect(copiedLineReturnAccount(base)).toBe(611n);
    // The key must be present: a plain copy has no move_reverse_cancel.
    expect(copiedLineReturnAccount({ ...base, context: {} })).toBeNull();
    // Cancelling reversals keep the sales account.
    expect(copiedLineReturnAccount({ ...base, context: { move_reverse_cancel: true } })).toBeNull();
    expect(copiedLineReturnAccount({ ...base, companyCountryCode: 'US' })).toBeNull();
    expect(copiedLineReturnAccount({ ...base, moveType: 'out_refund' })).toBeNull();
    expect(copiedLineReturnAccount({ ...base, displayType: 'line_note' })).toBeNull();
    expect(copiedLineReturnAccount({ ...base, journalReturnAccountId: null })).toBeNull();
  });

  test('a product created in a Turkish company gets tr610', () => {
    expect(productSalesReturnAccount({ companyCountryCode: 'TR', returnAccountId: 610n })).toBe(
      610n,
    );
    expect(
      productSalesReturnAccount({ companyCountryCode: 'TR', returnAccountId: null }),
    ).toBeNull();
    expect(
      productSalesReturnAccount({ companyCountryCode: 'US', returnAccountId: 610n }),
    ).toBeNull();
  });
});
