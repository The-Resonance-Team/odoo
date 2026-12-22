import { describe, expect, test } from 'bun:test';

import {
  checkMoveIdError,
  computeChecksAmount,
  computeDestinationAccountId,
  computePaymentAmountFromChecks,
  isLatamCheckTransfer,
  isOwnCheckOutboundPayment,
  latamCheckSource,
  liquidityAmount,
  postValidationError,
  shouldRelinkChecks,
  shouldRemoveMoveChecks,
  shouldRemoveNewChecks,
  triggerFieldsToSynchronize,
  voidPaymentLineIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_payment.py.
// Odoo tests: tests/test_own_checks.py (two 25 checks give amount 50) and
// tests/test_third_party_checks.py (transfer destination account).

describe('check amount computes', () => {
  test('new checks sum for a new-check method', () => {
    expect(
      computeChecksAmount({
        paymentMethodCode: 'own_checks',
        newCheckAmounts: [25, 25],
        moveCheckAmounts: [1],
      }),
    ).toBe(50);
    expect(
      computeChecksAmount({
        paymentMethodCode: 'new_third_party_checks',
        newCheckAmounts: [1, 2, 3],
        moveCheckAmounts: [],
      }),
    ).toBe(6);
  });

  test('moved checks sum for a move-check method', () => {
    expect(
      computeChecksAmount({
        paymentMethodCode: 'in_third_party_checks',
        newCheckAmounts: [25],
        moveCheckAmounts: [1, 2],
      }),
    ).toBe(3);
  });

  test('other methods have no checks amount', () => {
    expect(
      computeChecksAmount({
        paymentMethodCode: 'manual',
        newCheckAmounts: [25],
        moveCheckAmounts: [1],
      }),
    ).toBe(0);
  });

  test('an empty sum is zero', () => {
    expect(
      computeChecksAmount({
        paymentMethodCode: 'own_checks',
        newCheckAmounts: [],
        moveCheckAmounts: [],
      }),
    ).toBe(0);
  });

  test('the payment amount follows the checks only for check methods', () => {
    expect(computePaymentAmountFromChecks('own_checks', 50)).toBe(50);
    expect(computePaymentAmountFromChecks('manual', 50)).toBeNull();
  });
});

describe('_get_latam_checks source', () => {
  test('new-check methods read new checks, move-check methods moved checks', () => {
    expect(latamCheckSource('own_checks')).toBe('new_check');
    expect(latamCheckSource('new_third_party_checks')).toBe('new_check');
    expect(latamCheckSource('out_third_party_checks')).toBe('move_check');
    expect(latamCheckSource('return_third_party_checks')).toBe('move_check');
    expect(latamCheckSource('manual')).toBeNull();
    expect(latamCheckSource(null)).toBeNull();
  });
});

describe('_check_move_id', () => {
  const base = { hasMove: false, paymentMethodCode: 'own_checks', hasOutstandingAccount: false };

  test('a check payment without move and outstanding account is refused', () => {
    expect(checkMoveIdError(base)).toBe(
      'A payment with any Third Party Check or Own Check payment methods needs an outstanding account',
    );
  });

  test('a move or an outstanding account satisfies it', () => {
    expect(checkMoveIdError({ ...base, hasMove: true })).toBeNull();
    expect(checkMoveIdError({ ...base, hasOutstandingAccount: true })).toBeNull();
  });

  test('other methods are not constrained', () => {
    expect(checkMoveIdError({ ...base, paymentMethodCode: 'manual' })).toBeNull();
  });
});

describe('_compute_destination_account_id and _is_latam_check_transfer', () => {
  const base = {
    baseDestinationAccountId: 4n,
    hasMoveChecks: true,
    partnerId: null,
    companyPartnerId: 8n,
    transferAccountId: 9n,
  };

  test('moving checks without a partner uses the transfer account', () => {
    expect(computeDestinationAccountId(base)).toBe(9n);
  });

  test('a partner that is the company also uses the transfer account', () => {
    expect(computeDestinationAccountId({ ...base, partnerId: 8n })).toBe(9n);
  });

  test('another partner keeps the base account', () => {
    expect(computeDestinationAccountId({ ...base, partnerId: 7n })).toBe(4n);
  });

  test('without moved checks the base account stays', () => {
    expect(computeDestinationAccountId({ ...base, hasMoveChecks: false })).toBe(4n);
  });

  test('a transfer is a payment with no partner on the transfer account', () => {
    expect(
      isLatamCheckTransfer({ partnerId: null, destinationAccountId: 9n, transferAccountId: 9n }),
    ).toBe(true);
    expect(
      isLatamCheckTransfer({
        partnerId: null,
        destinationAccountId: null,
        transferAccountId: null,
      }),
    ).toBe(true);
    expect(
      isLatamCheckTransfer({ partnerId: 7n, destinationAccountId: 9n, transferAccountId: 9n }),
    ).toBe(false);
    expect(
      isLatamCheckTransfer({ partnerId: null, destinationAccountId: 4n, transferAccountId: 9n }),
    ).toBe(false);
  });
});

describe('post and undo decisions', () => {
  test('the trigger fields extend the base synchronize list', () => {
    expect(triggerFieldsToSynchronize(['amount'])).toEqual([
      'amount',
      'l10n_latam_new_check_ids',
      'payment_method_line_id',
    ]);
  });

  test('a draft own-check payment with an unlinked check relinks before posting', () => {
    const base = { state: 'draft', hasMove: true, paymentMethodCode: 'own_checks' };
    expect(shouldRelinkChecks({ ...base, checkOutstandingLineIds: [1n, null] })).toBe(true);
    expect(shouldRelinkChecks({ ...base, checkOutstandingLineIds: [1n, 2n] })).toBe(false);
    expect(shouldRelinkChecks({ ...base, state: 'paid', checkOutstandingLineIds: [null] })).toBe(
      false,
    );
    expect(shouldRelinkChecks({ ...base, hasMove: false, checkOutstandingLineIds: [null] })).toBe(
      false,
    );
  });

  test('checks of a mismatched method are removed on post', () => {
    expect(shouldRemoveNewChecks(true, 'manual')).toBe(true);
    expect(shouldRemoveNewChecks(true, 'own_checks')).toBe(false);
    expect(shouldRemoveNewChecks(false, 'manual')).toBe(false);

    expect(
      shouldRemoveMoveChecks({
        hasMoveChecks: true,
        paymentMethodCode: 'manual',
        skipRemoveCheck: false,
      }),
    ).toBe(true);
    expect(
      shouldRemoveMoveChecks({
        hasMoveChecks: true,
        paymentMethodCode: 'out_third_party_checks',
        skipRemoveCheck: false,
      }),
    ).toBe(false);
    expect(
      shouldRemoveMoveChecks({
        hasMoveChecks: true,
        paymentMethodCode: 'manual',
        skipRemoveCheck: true,
      }),
    ).toBe(false);
  });

  test('the post error joins messages as bullets', () => {
    expect(postValidationError([])).toBeNull();
    expect(postValidationError(['first', 'second'])).toBe('* first\n* second');
  });
});

describe('void and liquidity helpers', () => {
  test('only receivable and payable payment lines are unreconciled', () => {
    expect(
      voidPaymentLineIds([
        { id: 1n, accountType: 'asset_receivable' },
        { id: 2n, accountType: 'asset_current' },
        { id: 3n, accountType: 'liability_payable' },
      ]),
    ).toEqual([1n, 3n]);
  });

  test('liquidity amounts are signed by the payment type', () => {
    expect(liquidityAmount('inbound', 25)).toBe(25);
    expect(liquidityAmount('outbound', 25)).toBe(-25);
    expect(liquidityAmount(null, 25)).toBe(-25);
  });

  test('only outbound own checks link liquidity lines to checks', () => {
    expect(isOwnCheckOutboundPayment('own_checks', 'outbound')).toBe(true);
    expect(isOwnCheckOutboundPayment('own_checks', 'inbound')).toBe(false);
    expect(isOwnCheckOutboundPayment('new_third_party_checks', 'outbound')).toBe(false);
  });
});
