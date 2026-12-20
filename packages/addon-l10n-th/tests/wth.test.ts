import { describe, expect, test } from 'bun:test';

import {
  TH_TAWI_NO_ELIGIBLE_MESSAGE,
  TH_WTH_CONDITIONS,
  computeThWthCondition,
  filterThTawiPayments,
  isThTawiEligible,
  thTawiInvalidMessage,
  thTawiReportFilename,
  thWthConditionForPaymentVals,
} from '../index';
import type { ThTawiPaymentInput } from '../index';

describe('TH withholding condition', () => {
  test('the selection is the Odoo one', () => {
    expect(TH_WTH_CONDITIONS).toEqual([
      ['at_source', 'Withhold at source'],
      ['forever', 'Paid by payer (Forever/Gross-up)'],
      ['one_time', 'Paid by payer (One-time)'],
    ]);
  });

  test('a Thai bill withholding defaults to at source and keeps a manual value', () => {
    expect(computeThWthCondition({ withhold: 'bill', countryCode: 'TH', current: null })).toBe(
      'at_source',
    );
    expect(
      computeThWthCondition({ withhold: 'bill', countryCode: 'TH', current: 'one_time' }),
    ).toBe('one_time');
  });

  test('it resets for a payment withholding or a non-Thai payment', () => {
    expect(
      computeThWthCondition({ withhold: 'payment', countryCode: 'TH', current: 'forever' }),
    ).toBeNull();
    expect(
      computeThWthCondition({ withhold: 'bill', countryCode: 'VN', current: 'forever' }),
    ).toBeNull();
  });

  test('the payment register also requires an editable wizard', () => {
    expect(
      computeThWthCondition({
        withhold: 'bill',
        countryCode: 'TH',
        current: null,
        canEditWizard: false,
      }),
    ).toBeNull();
  });

  test('the wizard condition is copied only for a Thai non-payment withholding', () => {
    expect(
      thWthConditionForPaymentVals({
        withhold: 'bill',
        countryCode: 'TH',
        condition: 'one_time',
      }),
    ).toBe('one_time');
    expect(
      thWthConditionForPaymentVals({
        withhold: 'payment',
        countryCode: 'TH',
        condition: 'one_time',
      }),
    ).toBeNull();
    expect(
      thWthConditionForPaymentVals({
        withhold: 'bill',
        countryCode: 'VN',
        condition: 'one_time',
      }),
    ).toBeNull();
  });
});

const payment = (extra: Partial<ThTawiPaymentInput> = {}): ThTawiPaymentInput => ({
  state: 'paid',
  paymentType: 'outbound',
  countryCode: 'TH',
  withholdingLineIds: [1],
  ...extra,
});

describe('TH 50 Tawi decisions', () => {
  test('only a paid outbound Thai payment with withholding lines is eligible', () => {
    expect(isThTawiEligible(payment())).toBe(true);
    expect(isThTawiEligible(payment({ state: 'reconciled' }))).toBe(true);
    expect(isThTawiEligible(payment({ state: 'draft' }))).toBe(false);
    expect(isThTawiEligible(payment({ paymentType: 'inbound' }))).toBe(false);
    expect(isThTawiEligible(payment({ countryCode: 'VN' }))).toBe(false);
    expect(isThTawiEligible(payment({ withholdingLineIds: [] }))).toBe(false);
  });

  test('the filter keeps both lists in input order', () => {
    const valid1 = payment();
    const invalid = payment({ state: 'draft' });
    const valid2 = payment({ state: 'reconciled' });
    expect(filterThTawiPayments([valid1, invalid, valid2])).toEqual({
      valid: [valid1, valid2],
      invalid: [invalid],
    });
  });

  test('the report filename replaces slashes and the messages are Odoo text', () => {
    expect(thTawiReportFilename('INV/2026/0001')).toBe('WHT_INV-2026-0001.pdf');
    expect(thTawiReportFilename(null)).toBe('WHT_False.pdf');
    expect(thTawiInvalidMessage(['INV/1', 'INV/2'])).toBe(
      'Invalid payments skipped: INV/1, INV/2. The process will continue and print the valid payments.',
    );
    expect(TH_TAWI_NO_ELIGIBLE_MESSAGE).toBe('No eligible payments found for 50 Tawi report.');
  });
});
