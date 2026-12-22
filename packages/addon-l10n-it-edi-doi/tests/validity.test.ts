import { describe, expect, test } from 'bun:test';
import { getValidityErrors, getValidityWarnings } from '@odoo/addon-l10n-it-edi-doi';

import { COMPANY, declaration, EUR, ITALIAN_PARTNER } from './fixtures';

// declaration_of_intent.py:195-235.

describe('declaration validity errors', () => {
  test('matching references have no error', () => {
    expect(getValidityErrors(declaration(), COMPANY, ITALIAN_PARTNER, EUR)).toEqual([]);
  });

  test('company mismatch names both companies', () => {
    expect(
      getValidityErrors(declaration(), { id: 11, name: 'Other Company' }, ITALIAN_PARTNER, EUR),
    ).toEqual(['The Declaration of Intent belongs to company My Company, not Other Company.']);
  });

  test('currency mismatch names both currencies', () => {
    expect(
      getValidityErrors(declaration(), COMPANY, ITALIAN_PARTNER, {
        id: 2,
        name: 'USD',
        rounding: 0.01,
      }),
    ).toEqual(['The Declaration of Intent uses currency EUR, not USD.']);
  });

  test('partner mismatch compares the commercial partner', () => {
    expect(
      getValidityErrors(declaration(), COMPANY, { id: 21, name: 'Other Partner' }, EUR),
    ).toEqual(['The Declaration of Intent belongs to partner Italian Partner, not Other Partner.']);
  });

  test('an empty reference renders False like str(False)', () => {
    expect(getValidityErrors(declaration(), null, null, null)).toEqual([
      'The Declaration of Intent belongs to company My Company, not False.',
      'The Declaration of Intent uses currency EUR, not False.',
      'The Declaration of Intent belongs to partner Italian Partner, not False.',
    ]);
  });
});

describe('declaration validity warnings', () => {
  const base = {
    company: COMPANY,
    partner: ITALIAN_PARTNER,
    currency: EUR,
    date: '2019-06-01',
  };

  test('a valid active declaration has no warning', () => {
    expect(getValidityWarnings({ declaration: declaration(), ...base })).toEqual([]);
  });

  test('a draft declaration always warns', () => {
    // Draft is always reported, and the active check runs too without onlyBlocking.
    expect(getValidityWarnings({ declaration: declaration({ state: 'draft' }), ...base })).toEqual([
      'The Declaration of Intent is in draft.',
      'The Declaration of Intent must be active.',
    ]);
  });

  test('only blocking skips state and date when nothing is invoiced', () => {
    const terminated = declaration({ state: 'terminated' });
    expect(getValidityWarnings({ declaration: terminated, ...base, onlyBlocking: true })).toEqual(
      [],
    );
    expect(getValidityWarnings({ declaration: terminated, ...base })).toEqual([
      'The Declaration of Intent must be active.',
    ]);
  });

  test('a positive invoiced amount makes state and date blocking', () => {
    expect(
      getValidityWarnings({
        declaration: declaration({ state: 'terminated' }),
        ...base,
        date: '2020-06-01',
        invoicedAmount: 10,
        onlyBlocking: true,
      }),
    ).toEqual([
      'The Declaration of Intent must be active.',
      'The Declaration of Intent is valid from 2019-01-01 to 2019-12-31, not on 2020-06-01.',
    ]);
  });

  test('the date range is checked for invoices only', () => {
    expect(
      getValidityWarnings({
        declaration: declaration({ state: 'terminated' }),
        ...base,
        onlyBlocking: true,
        invoicedAmount: 10,
        salesOrder: true,
      }),
    ).toEqual(['The Declaration of Intent must be active.']);
    expect(
      getValidityWarnings({
        declaration: declaration(),
        ...base,
        date: '2020-01-01',
      }),
    ).toEqual([
      'The Declaration of Intent is valid from 2019-01-01 to 2019-12-31, not on 2020-01-01.',
    ]);
  });

  test('a missing date renders False', () => {
    expect(getValidityWarnings({ declaration: declaration(), ...base, date: null })).toEqual([
      'The Declaration of Intent is valid from 2019-01-01 to 2019-12-31, not on False.',
    ]);
  });

  test('the invoiced amount is compared at the declaration currency rounding', () => {
    // 0.004 rounds to 0.00: not positive, so only-blocking keeps skipping.
    expect(
      getValidityWarnings({
        declaration: declaration({ state: 'terminated' }),
        ...base,
        invoicedAmount: 0.004,
        onlyBlocking: true,
      }),
    ).toEqual([]);
    // 0.01 is positive at 0.01.
    expect(
      getValidityWarnings({
        declaration: declaration({ state: 'terminated' }),
        ...base,
        invoicedAmount: 0.01,
        onlyBlocking: true,
      }),
    ).toContain('The Declaration of Intent must be active.');
  });

  test('reference errors are included in the warnings', () => {
    expect(
      getValidityWarnings({
        declaration: declaration(),
        company: { id: 11, name: 'Other Company' },
        partner: ITALIAN_PARTNER,
        currency: EUR,
        date: '2019-06-01',
      }),
    ).toEqual(['The Declaration of Intent belongs to company My Company, not Other Company.']);
  });
});
