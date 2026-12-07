import { describe, expect, test } from 'bun:test';
import { computeMoveAmounts } from '@odoo/addon-account';
import type { MoveLineAmount } from '@odoo/addon-account';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py:1210-1290
// (_compute_amount, totals only). direction_sign is :1196-1203.

function line(
  values: Partial<MoveLineAmount> & Pick<MoveLineAmount, 'balance' | 'amountCurrency'>,
): MoveLineAmount {
  return values;
}

describe('computeMoveAmounts', () => {
  test('zero lines give signed zero totals on an invoice', () => {
    // direction_sign -1 times the float 0.0 is -0.0, as in Odoo's Python.
    expect(computeMoveAmounts({ moveType: 'out_invoice', lines: [] })).toEqual({
      amountUntaxed: -0,
      amountTax: -0,
      amountTotal: -0,
      amountUntaxedSigned: -0,
      amountUntaxedInCurrencySigned: -0,
      amountTaxSigned: -0,
      amountTotalSigned: -0,
      amountTotalInCurrencySigned: -0,
    });
  });

  test('zero lines on an entry keep the negated zeros of the signed fields', () => {
    expect(computeMoveAmounts({ moveType: 'entry', lines: [] })).toEqual({
      amountUntaxed: 0,
      amountTax: 0,
      amountTotal: 0,
      amountUntaxedSigned: -0,
      amountUntaxedInCurrencySigned: -0,
      amountTaxSigned: -0,
      amountTotalSigned: 0,
      amountTotalInCurrencySigned: 0,
    });
  });

  test('one product line on a customer invoice uses the -1 direction sign', () => {
    // out_invoice is inbound: direction_sign is -1 (account_move.py:1196-1203).
    const totals = computeMoveAmounts({
      moveType: 'out_invoice',
      lines: [line({ balance: 100, amountCurrency: 100, displayType: 'product' })],
    });
    expect(totals.amountUntaxed).toBe(-100);
    expect(totals.amountTax).toBe(-0);
    expect(totals.amountTotal).toBe(-100);
    expect(totals.amountUntaxedSigned).toBe(-100);
    expect(totals.amountUntaxedInCurrencySigned).toBe(-100);
    expect(totals.amountTaxSigned).toBe(-0);
    expect(totals.amountTotalSigned).toBe(-100);
    expect(totals.amountTotalInCurrencySigned).toBe(-100);
  });

  test('several invoice lines with a tax line split untaxed and tax', () => {
    const totals = computeMoveAmounts({
      moveType: 'out_invoice',
      lines: [
        line({ balance: 100, amountCurrency: 100, displayType: 'product' }),
        line({ balance: 21, amountCurrency: 21, displayType: 'tax' }),
        line({ balance: -121, amountCurrency: -121, displayType: 'payment_term' }),
      ],
    });
    expect(totals.amountUntaxed).toBe(-100);
    expect(totals.amountTax).toBe(-21);
    expect(totals.amountTotal).toBe(-121);
    expect(totals.amountUntaxedSigned).toBe(-100);
    expect(totals.amountTaxSigned).toBe(-21);
    expect(totals.amountTotalSigned).toBe(-121);
    expect(totals.amountTotalInCurrencySigned).toBe(-121);
  });

  test('a vendor bill uses the +1 direction sign', () => {
    // in_invoice is outbound: direction_sign is 1.
    const totals = computeMoveAmounts({
      moveType: 'in_invoice',
      lines: [
        line({ balance: 100, amountCurrency: 100, displayType: 'product' }),
        line({ balance: 21, amountCurrency: 21, displayType: 'tax' }),
      ],
    });
    expect(totals.amountUntaxed).toBe(100);
    expect(totals.amountTax).toBe(21);
    expect(totals.amountTotal).toBe(121);
    expect(totals.amountUntaxedSigned).toBe(-100);
    expect(totals.amountTaxSigned).toBe(-21);
    expect(totals.amountTotalSigned).toBe(-121);
    expect(totals.amountTotalInCurrencySigned).toBe(-121);
  });

  test('refunds flip the direction sign', () => {
    const outRefund = computeMoveAmounts({
      moveType: 'out_refund',
      lines: [line({ balance: 50, amountCurrency: 50, displayType: 'product' })],
    });
    const inRefund = computeMoveAmounts({
      moveType: 'in_refund',
      lines: [line({ balance: 50, amountCurrency: 50, displayType: 'product' })],
    });
    // out_refund is outbound (+1); in_refund is inbound (-1).
    expect(outRefund.amountTotal).toBe(50);
    expect(inRefund.amountTotal).toBe(-50);
  });

  test('a rounding line counts as tax only with a tax repartition line', () => {
    const withRepartition = computeMoveAmounts({
      moveType: 'out_invoice',
      lines: [
        line({
          balance: 1,
          amountCurrency: 1,
          displayType: 'rounding',
          taxRepartitionLineId: 7n,
        }),
      ],
    });
    const withoutRepartition = computeMoveAmounts({
      moveType: 'out_invoice',
      lines: [line({ balance: 1, amountCurrency: 1, displayType: 'rounding' })],
    });
    expect(withRepartition.amountTax).toBe(-1);
    expect(withRepartition.amountUntaxed).toBe(-0);
    expect(withoutRepartition.amountTax).toBe(-0);
    expect(withoutRepartition.amountUntaxed).toBe(-1);
  });

  test('a miscellaneous entry counts only debit lines and uses absolute totals', () => {
    const totals = computeMoveAmounts({
      moveType: 'entry',
      lines: [
        line({ balance: 50, amountCurrency: 50, debit: 50 }),
        line({ balance: -50, amountCurrency: -50, debit: 0 }),
        line({ balance: 30, amountCurrency: 30, debit: 30 }),
      ],
    });
    expect(totals.amountTotal).toBe(80);
    expect(totals.amountTotalSigned).toBe(80);
    expect(totals.amountTotalInCurrencySigned).toBe(80);
    expect(totals.amountUntaxed).toBe(0);
    expect(totals.amountTax).toBe(0);
  });

  test('a negative entry balance keeps the absolute total', () => {
    const totals = computeMoveAmounts({
      moveType: 'entry',
      lines: [line({ balance: -80, amountCurrency: -80, debit: 0 })],
    });
    expect(totals.amountTotal).toBe(0);
    expect(totals.amountTotalSigned).toBe(0);
  });

  test('the sum keeps Odoo line order and IEEE doubles', () => {
    // Python and JavaScript both sum left to right in float64.
    const totals = computeMoveAmounts({
      moveType: 'out_invoice',
      lines: [
        line({ balance: 0.1, amountCurrency: 0.1, displayType: 'product' }),
        line({ balance: 0.2, amountCurrency: 0.2, displayType: 'product' }),
      ],
    });
    expect(totals.amountUntaxed).toBe(-(0.1 + 0.2));
  });
});
