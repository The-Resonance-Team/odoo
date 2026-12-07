import { describe, expect, test } from 'bun:test';

import { computeMoveLineAccountIds } from '../index';

import type { MoveLineAccountMove } from '../index';

describe('_compute_account_id (account_move_line.py:725-796)', () => {
  const move = (overrides: Partial<MoveLineAccountMove> = {}): MoveLineAccountMove => ({
    id: 10,
    moveType: 'out_invoice',
    fiscalPosition: null,
    journalDefaultAccountId: 90,
    partnerReceivableAccountId: 11,
    partnerPayableAccountId: 12,
    companyPartnerReceivableAccountId: 13,
    companyPartnerPayableAccountId: 14,
    companyReceivableAccountId: 15,
    companyPayableAccountId: 16,
    lines: [],
    ...overrides,
  });

  test('a payment term line of a sale takes the receivable account of the partner', () => {
    const result = computeMoveLineAccountIds([
      move({ lines: [{ id: 1, displayType: 'payment_term', accountId: null }] }),
    ]);
    expect(result.get(1)).toBe(11);
  });

  test('a stored payment-term line outside the computed set provides the previous account', () => {
    const result = computeMoveLineAccountIds([
      move({
        computedLineIds: [1],
        lines: [
          { id: 1, displayType: 'payment_term', accountId: null },
          { id: 99, displayType: 'payment_term', accountId: 77 },
        ],
      }),
    ]);
    expect(result.get(1)).toBe(77);
  });

  test('a payment term line of a purchase takes the payable account', () => {
    const result = computeMoveLineAccountIds([
      move({
        moveType: 'in_invoice',
        lines: [{ id: 1, displayType: 'payment_term', accountId: null }],
      }),
    ]);
    expect(result.get(1)).toBe(12);
  });

  test('the fiscal position maps the payment term account', () => {
    const result = computeMoveLineAccountIds([
      move({
        fiscalPosition: { id: 1, accountMap: new Map([[11, 99]]) },
        lines: [{ id: 1, displayType: 'payment_term', accountId: null }],
      }),
    ]);
    expect(result.get(1)).toBe(99);
  });

  test('a sale product line takes the income account, a purchase line the expense', () => {
    const accounts = { income: 21, expense: 22, stockValuation: 23 };
    const sale = computeMoveLineAccountIds([
      move({
        lines: [
          { id: 1, displayType: 'product', accountId: 30, productId: 5, productAccounts: accounts },
        ],
      }),
    ]);
    expect(sale.get(1)).toBe(21);
    const purchase = computeMoveLineAccountIds([
      move({
        moveType: 'in_invoice',
        lines: [
          { id: 1, displayType: 'product', accountId: 30, productId: 5, productAccounts: accounts },
        ],
      }),
    ]);
    expect(purchase.get(1)).toBe(22);
  });

  test('a purchase product line with inventory valuation takes the stock account', () => {
    const result = computeMoveLineAccountIds([
      move({
        moveType: 'in_invoice',
        lines: [
          {
            id: 1,
            displayType: 'product',
            accountId: 30,
            productId: 5,
            productAccounts: { income: 21, expense: 22, stockValuation: 23 },
            useInventoryValuation: true,
          },
        ],
      }),
    ]);
    expect(result.get(1)).toBe(23);
  });

  test('the fallback copies the single account of the previous two same-type lines', () => {
    const result = computeMoveLineAccountIds([
      move({
        lines: [
          { id: 1, displayType: 'product', accountId: 40 },
          { id: 2, displayType: 'product', accountId: 40 },
          { id: 3, displayType: 'product', accountId: null },
        ],
      }),
    ]);
    expect(result.get(3)).toBe(40);
  });

  test('the fallback uses the journal default account when the previous accounts differ', () => {
    const result = computeMoveLineAccountIds([
      move({
        lines: [
          { id: 1, displayType: 'product', accountId: 40 },
          { id: 2, displayType: 'product', accountId: 41 },
          { id: 3, displayType: 'product', accountId: null },
        ],
      }),
    ]);
    expect(result.get(3)).toBe(90);
  });
});
