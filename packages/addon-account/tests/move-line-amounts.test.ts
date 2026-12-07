import { describe, expect, test } from 'bun:test';

import { computeMoveLineAmountCurrency, computeMoveLineBalance } from '../index';

describe('_compute_balance (account_move_line.py:841-860)', () => {
  test('a section or note has no balance', () => {
    expect(
      computeMoveLineBalance({
        displayType: 'line_section',
        moveIsInvoice: false,
        existingLines: [],
        outdatedLines: [],
        newLines: [],
      }),
    ).toBe(false);
  });

  test('an invoice line starts at zero', () => {
    expect(
      computeMoveLineBalance({
        displayType: 'product',
        moveIsInvoice: true,
        existingLines: [{ id: 1, balance: 12 }],
        outdatedLines: [],
        newLines: [],
      }),
    ).toBe(0);
  });

  test('a company-currency line balances the entry: existing minus outdated plus new', () => {
    const balance = computeMoveLineBalance({
      displayType: 'product',
      moveIsInvoice: false,
      existingLines: [
        { id: 1, balance: 10 },
        { id: 2, balance: 20 },
      ],
      outdatedLines: [{ id: 2, balance: 20 }],
      newLines: [{ id: 3, balance: -5 }],
    });
    expect(balance).toBe(-5);
  });

  test('a zero line keeps the sign of a negated float zero', () => {
    const balance = computeMoveLineBalance({
      displayType: 'product',
      moveIsInvoice: false,
      existingLines: [{ id: 1, balance: 0 }],
      outdatedLines: [],
      newLines: [],
    });
    expect(Object.is(balance, -0)).toBe(true);
  });
});

describe('_compute_amount_currency (account_move_line.py:892-899)', () => {
  const base = {
    amountCurrency: false as const,
    balance: 10,
    currencyRate: 1.5,
    currencyId: 2,
    companyCurrencyId: 1,
    currencyRounding: 0.01,
    moveIsInvoice: false,
  };

  test('a foreign-currency line rounds the balance at the currency rate', () => {
    expect(computeMoveLineAmountCurrency(base)).toBe(15);
    expect(computeMoveLineAmountCurrency({ ...base, balance: 1.005 })).toBe(1.51);
  });

  test('a company-currency line of a non-invoice is its balance', () => {
    expect(computeMoveLineAmountCurrency({ ...base, currencyId: 1, amountCurrency: 3 })).toBe(10);
  });

  test('an invoice line keeps its amount in company currency', () => {
    expect(
      computeMoveLineAmountCurrency({
        ...base,
        currencyId: 1,
        moveIsInvoice: true,
        amountCurrency: 3,
      }),
    ).toBe(3);
  });

  test('a zero line stays zero and an already set amount is not recomputed', () => {
    expect(computeMoveLineAmountCurrency({ ...base, balance: 0 })).toBe(0);
    expect(computeMoveLineAmountCurrency({ ...base, amountCurrency: 7 })).toBe(7);
  });
});
