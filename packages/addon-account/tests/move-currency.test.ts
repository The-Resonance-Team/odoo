import { describe, expect, test } from 'bun:test';
import { computeMoveCurrency } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py:1154-1164
// (_compute_currency_id). The chain is a Python `or`: the first truthy id wins.

describe('computeMoveCurrency', () => {
  test('a statement line foreign currency wins over everything', () => {
    expect(
      computeMoveCurrency({
        statementLineForeignCurrencyId: 1n,
        journalCurrencyId: 2n,
        currencyId: 3n,
        journalCompanyCurrencyId: 4n,
      }),
    ).toBe(1n);
  });

  test('the journal currency wins without a statement line currency', () => {
    expect(
      computeMoveCurrency({
        statementLineForeignCurrencyId: null,
        journalCurrencyId: 2n,
        currencyId: 3n,
        journalCompanyCurrencyId: 4n,
      }),
    ).toBe(2n);
  });

  test('an existing move currency is kept when the journal has none', () => {
    expect(
      computeMoveCurrency({
        journalCurrencyId: null,
        currencyId: 3n,
        journalCompanyCurrencyId: 4n,
      }),
    ).toBe(3n);
  });

  test('a company-currency move falls back to the journal company currency', () => {
    expect(
      computeMoveCurrency({
        statementLineForeignCurrencyId: null,
        journalCurrencyId: null,
        currencyId: null,
        journalCompanyCurrencyId: 4n,
      }),
    ).toBe(4n);
  });

  test('zero ids are skipped like Python False', () => {
    expect(
      computeMoveCurrency({
        statementLineForeignCurrencyId: 0n,
        journalCurrencyId: 2n,
        journalCompanyCurrencyId: 4n,
      }),
    ).toBe(2n);
  });

  test('the last operand is returned when every id is unset', () => {
    expect(computeMoveCurrency({})).toBeNull();
  });
});
