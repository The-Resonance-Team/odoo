import { describe, expect, test } from 'bun:test';

import {
  batchNeedsCheck,
  partnerBankForPayment,
  paymentNeedsCheck,
  PL_BANK_VERIFICATION_LIMIT,
  PL_VERIFICATION_STATUSES,
} from '@odoo/addon-l10n-pl';

const pln = { name: 'PLN', rounding: 0.01 };
const eur = { name: 'EUR', rounding: 0.01 };
const plPartner = { countryCode: 'PL' };
const dePartner = { countryCode: 'DE' };

describe('account.payment._payment_need_check (l10n_pl models/account_payment.py:23-33)', () => {
  test('the limit is 15000', () => {
    expect(PL_BANK_VERIFICATION_LIMIT).toBe(15000);
  });

  test.each([
    {
      label: 'PL outbound 15000 PLN',
      partner: plPartner,
      type: 'outbound',
      amounts: [15000],
      currency: pln,
      expected: true,
    },
    {
      label: 'PL outbound above 15000 PLN',
      partner: plPartner,
      type: 'outbound',
      amounts: [15000.01],
      currency: pln,
      expected: true,
    },
    {
      label: 'PL outbound just under',
      partner: plPartner,
      type: 'outbound',
      amounts: [14999.99],
      currency: pln,
      expected: false,
    },
    {
      label: 'one amount of a batch reaches it',
      partner: plPartner,
      type: 'outbound',
      amounts: [500, 16000],
      currency: pln,
      expected: true,
    },
    {
      label: 'no amount reaches it',
      partner: plPartner,
      type: 'outbound',
      amounts: [500, 14999],
      currency: pln,
      expected: false,
    },
    {
      label: 'no amount at all',
      partner: plPartner,
      type: 'outbound',
      amounts: [],
      currency: pln,
      expected: false,
    },
    {
      label: 'EUR currency',
      partner: plPartner,
      type: 'outbound',
      amounts: [15000],
      currency: eur,
      expected: false,
    },
    {
      label: 'inbound payment',
      partner: plPartner,
      type: 'inbound',
      amounts: [15000],
      currency: pln,
      expected: false,
    },
    {
      label: 'non-PL partner',
      partner: dePartner,
      type: 'outbound',
      amounts: [15000],
      currency: pln,
      expected: false,
    },
    {
      label: 'no country',
      partner: { countryCode: null },
      type: 'outbound',
      amounts: [15000],
      currency: pln,
      expected: false,
    },
  ])('$label', ({ partner, type, amounts, currency, expected }) => {
    expect(paymentNeedsCheck(partner, type, amounts, currency)).toBe(expected);
  });

  test('the batch predicate applies the same decision to moves', () => {
    expect(
      batchNeedsCheck({
        partner: plPartner,
        paymentType: 'outbound',
        moveAmounts: [100, 15000],
        currency: pln,
      }),
    ).toBe(true);
    expect(
      batchNeedsCheck({
        partner: plPartner,
        paymentType: 'outbound',
        moveAmounts: [100, 200],
        currency: pln,
      }),
    ).toBe(false);
  });
});

describe('partner bank selection (account_payment.py:55-58, wizard:95-99)', () => {
  test('an explicit bank wins over the partner first bank', () => {
    expect(partnerBankForPayment('bank-b', ['bank-a', 'bank-b'])).toBe('bank-b');
    expect(partnerBankForPayment(null, ['bank-a', 'bank-b'])).toBe('bank-a');
    expect(partnerBankForPayment(null, [])).toBeNull();
  });
});

describe('verification status selection (bank_account_verification.py:20-44)', () => {
  test('pins the five values and their labels', () => {
    expect(PL_VERIFICATION_STATUSES.map((status) => status.value)).toEqual([
      'valid',
      'invalid',
      'incomplete_partner',
      'not_found_partner',
      'error',
    ]);
    expect(PL_VERIFICATION_STATUSES.map((status) => status.label)).toEqual([
      'Valid',
      'Invalid',
      'Incomplete partner',
      'Partner not found',
      'An error occurred during check with Government API',
    ]);
  });
});
