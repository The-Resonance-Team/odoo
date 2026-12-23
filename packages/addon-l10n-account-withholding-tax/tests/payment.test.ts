import { describe, expect, test } from 'bun:test';

import {
  checkPaymentMethodLineApplies,
  checkSinglePayment,
  collectLiquidityAccountIds,
  computePaymentPaidFactor,
  computeWithholdingAmount,
  computeWithholdingHideName,
  computeWithholdingNetAmount,
  getTriggerFieldsToSynchronize,
  isWithholdEntry,
  onchangeWithholdingLineIds,
  partitionWithholdPayments,
  shouldPrepareMoveWithholdingLines,
  shouldSkipLiquidityLines,
  type PlaceholderLineValues,
  computeWithholdingTypeTaxUse,
} from '@odoo/addon-l10n-account-withholding-tax';

const placeholderLine = (
  overrides: Partial<PlaceholderLineValues> = {},
): PlaceholderLineValues => ({
  id: 1,
  name: null,
  withholdingSequenceId: 5,
  placeholderType: 'given_by_sequence',
  previousPlaceholderType: 'given_by_sequence',
  ...overrides,
});

describe('payment withholding amounts', () => {
  test('the withholding amount sums the lines', () => {
    // models/account_payment.py:81-84.
    expect(computeWithholdingAmount([{ amount: 100 }, { amount: 50.5 }])).toBe(150.5);
    expect(computeWithholdingAmount([])).toBe(0);
  });

  test('the net amount subtracts them from the payment amount', () => {
    // models/account_payment.py:86-89.
    expect(computeWithholdingNetAmount(1000, 100)).toBe(900);
  });

  test('the sequence column is hidden when no line has a sequence', () => {
    // models/account_payment.py:91-94.
    expect(computeWithholdingHideName([{ withholdingSequenceId: null }])).toBe(true);
    expect(
      computeWithholdingHideName([{ withholdingSequenceId: null }, { withholdingSequenceId: 5 }]),
    ).toBe(false);
    expect(computeWithholdingHideName([])).toBe(true);
  });
});

describe('onchangeWithholdingLineIds', () => {
  // models/account_payment.py:100-113.
  const sequenceFor = () => ({ numberNextActual: 1, getNextChar: (n: number) => String(n) });

  test('nothing happens when the feature is hidden', () => {
    expect(
      onchangeWithholdingLineIds({
        displayWithholding: false,
        lines: [
          placeholderLine({
            placeholderType: 'given_by_name',
            previousPlaceholderType: 'given_by_sequence',
          }),
        ],
        sequenceFor,
      }),
    ).toBeNull();
  });

  test('nothing happens when no placeholder type changed', () => {
    expect(
      onchangeWithholdingLineIds({
        displayWithholding: true,
        lines: [placeholderLine()],
        sequenceFor,
      }),
    ).toBeNull();
  });

  test('the wizard guard stops it when the lines cannot be edited', () => {
    expect(
      onchangeWithholdingLineIds({
        displayWithholding: true,
        canEditWizard: false,
        lines: [
          placeholderLine({
            placeholderType: 'given_by_name',
            previousPlaceholderType: 'given_by_sequence',
          }),
        ],
        sequenceFor,
      }),
    ).toBeNull();
  });

  test('changed placeholders are updated', () => {
    expect(
      onchangeWithholdingLineIds({
        displayWithholding: true,
        lines: [
          placeholderLine({
            placeholderType: 'given_by_name',
            previousPlaceholderType: 'given_by_sequence',
          }),
        ],
        sequenceFor,
      }),
    ).toEqual([{ id: 1, placeholderValue: null, previousPlaceholderType: 'given_by_name' }]);
  });
});

describe('payment move wiring decisions', () => {
  test('the synchronized trigger fields are extended', () => {
    // models/account_payment.py:119-122.
    expect(getTriggerFieldsToSynchronize(['move_id', 'amount'])).toEqual([
      'move_id',
      'amount',
      'withholding_line_ids',
      'withhold',
    ]);
  });

  test('withholding lines are added to the move unless the mode is payment only', () => {
    // models/account_payment.py:124-129.
    expect(
      shouldPrepareMoveWithholdingLines({ withhold: 'withhold_pay', hasWithholdingLines: true }),
    ).toBe(true);
    expect(
      shouldPrepareMoveWithholdingLines({ withhold: 'withhold', hasWithholdingLines: true }),
    ).toBe(true);
    expect(
      shouldPrepareMoveWithholdingLines({ withhold: 'payment', hasWithholdingLines: true }),
    ).toBe(false);
    expect(
      shouldPrepareMoveWithholdingLines({ withhold: 'withhold_pay', hasWithholdingLines: false }),
    ).toBe(false);
  });

  test('a withholding-only payment has no liquidity line', () => {
    // models/account_payment.py:147-155.
    expect(shouldSkipLiquidityLines({ withhold: 'withhold', hasWithholdingLines: true })).toBe(
      true,
    );
    expect(shouldSkipLiquidityLines({ withhold: 'withhold', hasWithholdingLines: false })).toBe(
      false,
    );
    expect(shouldSkipLiquidityLines({ withhold: 'withhold_pay', hasWithholdingLines: true })).toBe(
      false,
    );
  });

  test('the payment method check is skipped for withholding-only payments', () => {
    // models/account_payment.py:157-159.
    expect(checkPaymentMethodLineApplies('withhold')).toBe(false);
    expect(checkPaymentMethodLineApplies('withhold_pay')).toBe(true);
    expect(checkPaymentMethodLineApplies('payment')).toBe(true);
  });

  test('payments are split into withholding-only and regular ones in order', () => {
    // models/account_payment.py:131-145.
    const payments = [
      { id: 1, withhold: 'withhold' as const },
      { id: 2, withhold: 'payment' as const },
      { id: 3, withhold: 'withhold' as const },
    ];
    const split = partitionWithholdPayments(payments);
    expect(split.withhold.map((p) => p.id)).toEqual([1, 3]);
    expect(split.regular.map((p) => p.id)).toEqual([2]);
  });

  test('a withholding entry is an entry created by a withholding-only payment', () => {
    // models/account_move.py:128-133.
    expect(isWithholdEntry({ moveType: 'entry', originPaymentWithhold: 'withhold' })).toBe(true);
    expect(isWithholdEntry({ moveType: 'entry', originPaymentWithhold: 'withhold_pay' })).toBe(
      false,
    );
    expect(isWithholdEntry({ moveType: 'out_invoice', originPaymentWithhold: 'withhold' })).toBe(
      false,
    );
    expect(isWithholdEntry({ moveType: 'entry', originPaymentWithhold: null })).toBe(false);
  });
});

describe('payment withholding line', () => {
  test('the side follows the tax, else the payment type', () => {
    // models/account_payment_withholding_line.py:34-40.
    expect(
      computeWithholdingTypeTaxUse({ taxTypeTaxUse: 'purchase', paymentType: 'inbound' }),
    ).toBe('purchase');
    expect(computeWithholdingTypeTaxUse({ taxTypeTaxUse: null, paymentType: 'inbound' })).toBe(
      'sale',
    );
    expect(computeWithholdingTypeTaxUse({ taxTypeTaxUse: null, paymentType: 'outbound' })).toBe(
      'purchase',
    );
  });

  test('a withholding-only payment prorates on the withheld total', () => {
    // models/account_payment_withholding_line.py:62-82.
    expect(
      computePaymentPaidFactor({ withhold: 'withhold', amount: 50, totalWithholding: 200 }),
    ).toBe(0.25);
    expect(
      computePaymentPaidFactor({ withhold: 'withhold', amount: 50, totalWithholding: 0 }),
    ).toBe(0);
    expect(
      computePaymentPaidFactor({ withhold: 'withhold_pay', amount: 50, totalWithholding: 200 }),
    ).toBe(1);
  });

  test('liquidity accounts are collected without empty ids or duplicates', () => {
    // models/account_payment_withholding_line.py:100-112.
    expect(collectLiquidityAccountIds([null, 1, 1, 0, 2])).toEqual([1, 2]);
    expect(collectLiquidityAccountIds([])).toEqual([]);
  });

  test('all lines must belong to one payment', () => {
    // models/account_payment_withholding_line.py:88-94.
    // Odoo asserts len(self.payment_id) == 1: an empty recordset fails too.
    expect(checkSinglePayment([])).toBe(
      'All withholding lines in self must have the same payment.',
    );
    expect(checkSinglePayment([1, 1])).toBeNull();
    expect(checkSinglePayment([1, 2])).toBe(
      'All withholding lines in self must have the same payment.',
    );
  });
});
