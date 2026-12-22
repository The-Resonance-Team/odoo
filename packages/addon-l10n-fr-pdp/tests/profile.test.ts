import { describe, expect, test } from 'bun:test';

import {
  PAID_STATES,
  UBL_PAID_STATES,
  getProfileId,
  FR_PMT_NOTE,
  FR_PMD_NOTE,
  FR_AAB_NO_DISCOUNT_NOTE,
  FR_TXD_TAX_UNIT_NOTE,
  getDefaultNotes,
} from '../index';

describe('profile id (account_edi_common.py:43-76)', () => {
  const profile = (overrides: Partial<Parameters<typeof getProfileId>[0]> = {}) =>
    getProfileId({
      taxScopes: ['consu'],
      amountResidualIsZero: false,
      paymentState: 'not_paid',
      isDownpayment: false,
      hasDownpaymentLines: false,
      ...overrides,
    });

  test('scope letters: B goods, S services, M mixed', () => {
    expect(profile()).toBe('B1');
    expect(profile({ taxScopes: ['service'] })).toBe('S1');
    expect(profile({ taxScopes: ['consu', 'service'] })).toBe('M1');
    expect(profile({ taxScopes: [null] })).toBe('B1');
  });

  test('number 2 when already paid, 4 after a downpayment, else 1', () => {
    expect(profile({ amountResidualIsZero: true, paymentState: 'paid' })).toBe('B2');
    expect(profile({ amountResidualIsZero: true, paymentState: 'in_payment' })).toBe('B2');
    expect(profile({ amountResidualIsZero: true, paymentState: 'reversed' })).toBe('B2');
    expect(profile({ amountResidualIsZero: false, paymentState: 'paid' })).toBe('B1');
    expect(profile({ amountResidualIsZero: true, paymentState: 'partial' })).toBe('B1');
    expect(profile({ hasDownpaymentLines: true })).toBe('B4');
    expect(profile({ taxScopes: ['service'], hasDownpaymentLines: true })).toBe('S4');
    expect(profile({ taxScopes: ['consu', 'service'], hasDownpaymentLines: true })).toBe('M4');
    // A downpayment invoice itself is not a "final invoice after downpayment".
    expect(profile({ isDownpayment: true, hasDownpaymentLines: true })).toBe('B1');
    // Paid wins over the downpayment branch.
    expect(
      profile({
        amountResidualIsZero: true,
        paymentState: 'paid',
        hasDownpaymentLines: true,
      }),
    ).toBe('B2');
  });

  test('the CII and UBL paid sets differ on reversed', () => {
    expect([...PAID_STATES].sort()).toEqual(['in_payment', 'paid', 'reversed']);
    expect([...UBL_PAID_STATES].sort()).toEqual(['in_payment', 'paid']);
  });
});

describe('mandatory notes (account_edi_common.py:22-41; account_move.py:285-302)', () => {
  test('only French companies get notes', () => {
    expect(
      getDefaultNotes({
        isFrenchCompany: false,
        paymentTermNotePlaintext: null,
        earlyDiscount: false,
        hasTaxUnit: false,
      }),
    ).toEqual({});
  });

  test('the PMT, PMD and AAB notes are always present for a French company', () => {
    const notes = getDefaultNotes({
      isFrenchCompany: true,
      paymentTermNotePlaintext: null,
      earlyDiscount: false,
      hasTaxUnit: false,
    });
    expect(Object.keys(notes)).toEqual(['PMT', 'PMD', 'AAB']);
    expect(notes.PMT).toBe(FR_PMT_NOTE);
    expect(notes.PMD).toBe(FR_PMD_NOTE);
    expect(notes.AAB).toBe(FR_AAB_NO_DISCOUNT_NOTE);
    expect(notes.PMT).toBe(
      'In the event of late payment, a flat-rate fee of €40 for collection costs will be charged (Articles L.441-10 and D.441-5 of the Code de commerce).',
    );
    expect(notes.PMD).toBe(
      'Late payment penalties at an annual rate of 10% are applied if the payment is made after the due date.',
    );
    expect(notes.AAB).toBe('No discount for early payment.');
  });

  test('an early-payment term replaces AAB with its note and a tax unit adds TXD', () => {
    const notes = getDefaultNotes({
      isFrenchCompany: true,
      paymentTermNotePlaintext: '10 days, 2% discount',
      earlyDiscount: true,
      hasTaxUnit: true,
    });
    expect(notes.AAB).toBe('10 days, 2% discount');
    expect(notes.TXD).toBe(FR_TXD_TAX_UNIT_NOTE);
    expect(Object.keys(notes)).toEqual(['PMT', 'PMD', 'AAB', 'TXD']);
  });
});
