import { describe, expect, test } from 'bun:test';

import { categorizePaymentLines, type PaymentLineFacts } from '@odoo/addon-account-payment-interco';

// Source: odoo-old/addons/account/models/account_payment.py:250-279
// (Odoo 20 @ 67611077d3ee).

function line(overrides: Partial<PaymentLineFacts> = {}): PaymentLineFacts {
  return {
    accountId: 100,
    accountType: 'asset_receivable',
    companyTransferAccountId: null,
    isLiquidityAccount: false,
    ...overrides,
  };
}

describe('_seek_for_lines (account_payment.py:250-279)', () => {
  test('receivable and payable lines are counterparts', () => {
    const receivable = line();
    const payable = line({ accountId: 101, accountType: 'liability_payable' });
    expect(categorizePaymentLines([receivable, payable])).toEqual({
      liquidity: [],
      counterpart: [receivable, payable],
      writeoff: [],
    });
  });

  test('the company transfer account is a counterpart whatever its type', () => {
    const transfer = line({ accountId: 102, accountType: 'equity', companyTransferAccountId: 102 });
    expect(categorizePaymentLines([transfer]).counterpart).toEqual([transfer]);
  });

  test('a liquidity account wins over its account type', () => {
    const liquidity = line({ isLiquidityAccount: true });
    expect(categorizePaymentLines([liquidity])).toEqual({
      liquidity: [liquidity],
      counterpart: [],
      writeoff: [],
    });
  });

  test('any other account is a write-off', () => {
    const liquidity = line({ isLiquidityAccount: true });
    const counterpart = line();
    const writeoff = line({ accountId: 103, accountType: 'expense' });
    expect(categorizePaymentLines([liquidity, counterpart, writeoff]).writeoff).toEqual([writeoff]);
  });

  test('a lone write-off becomes liquidity when there is none', () => {
    const writeoff = line({ accountId: 103, accountType: 'expense' });
    expect(categorizePaymentLines([writeoff])).toEqual({
      liquidity: [writeoff],
      counterpart: [],
      writeoff: [],
    });
  });

  test('a lone write-off becomes the counterpart when liquidity exists', () => {
    const liquidity = line({ isLiquidityAccount: true });
    const writeoff = line({ accountId: 103, accountType: 'expense' });
    expect(categorizePaymentLines([liquidity, writeoff])).toEqual({
      liquidity: [liquidity],
      counterpart: [writeoff],
      writeoff: [],
    });
  });

  test('a lone write-off stays when both groups exist', () => {
    const liquidity = line({ isLiquidityAccount: true });
    const counterpart = line();
    const writeoff = line({ accountId: 103, accountType: 'expense' });
    expect(categorizePaymentLines([liquidity, counterpart, writeoff]).writeoff).toEqual([writeoff]);
  });

  test('several write-offs stay write-offs', () => {
    const first = line({ accountId: 103, accountType: 'expense' });
    const second = line({ accountId: 104, accountType: 'expense' });
    expect(categorizePaymentLines([first, second]).writeoff).toEqual([first, second]);
  });

  test('no lines gives three empty groups', () => {
    expect(categorizePaymentLines([])).toEqual({ liquidity: [], counterpart: [], writeoff: [] });
  });
});
