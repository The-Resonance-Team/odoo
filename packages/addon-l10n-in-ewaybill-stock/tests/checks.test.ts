import { describe, expect, test } from 'bun:test';

import {
  checkEwaybillState,
  checkStockEwaybillLines,
  printDecision,
  resetToPendingDecision,
  setToChallanDecision,
  type ResetToPendingValues,
} from '@odoo/addon-l10n-in-ewaybill-stock';

describe('checkStockEwaybillLines', () => {
  test('a missing HSN code names the product', () => {
    expect(
      checkStockEwaybillLines([
        { productName: 'product_a', hsnCode: null },
        { productName: 'product_b', hsnCode: '111111' },
      ]),
    ).toEqual(['HSN code is not set in product product_a']);
  });

  test('the HSN code is reduced to its digits before the numeric check', () => {
    expect(checkStockEwaybillLines([{ productName: 'product_a', hsnCode: '11-11 11' }])).toEqual(
      [],
    );
    // Non-digits alone extract to '' and read as a missing code.
    expect(checkStockEwaybillLines([{ productName: 'product_a', hsnCode: 'abc' }])).toEqual([
      'HSN code is not set in product product_a',
    ]);
  });

  test('one message per move, in move order', () => {
    expect(
      checkStockEwaybillLines([
        { productName: 'first', hsnCode: null },
        { productName: 'second', hsnCode: '' },
      ]),
    ).toEqual(['HSN code is not set in product first', 'HSN code is not set in product second']);
  });
});

describe('checkEwaybillState', () => {
  test('a linked account move must be posted', () => {
    expect(checkEwaybillState({ accountMoveState: 'draft' })).toEqual([
      'An E-waybill cannot be generated for a Draft move.',
    ]);
    expect(checkEwaybillState({ accountMoveState: 'cancel' })).toEqual([
      'An E-waybill cannot be generated for a Cancelled move.',
    ]);
    expect(checkEwaybillState({ accountMoveState: 'posted' })).toEqual([]);
  });

  test('an outgoing picking must be done', () => {
    expect(checkEwaybillState({ pickingState: 'assigned', isIncoming: false })).toEqual([
      'An E-waybill cannot be generated for a Ready document.',
    ]);
    expect(checkEwaybillState({ pickingState: 'done', isIncoming: false })).toEqual([]);
  });

  test('an incoming picking may be done or ready', () => {
    expect(checkEwaybillState({ pickingState: 'assigned', isIncoming: true })).toEqual([]);
    expect(checkEwaybillState({ pickingState: 'done', isIncoming: true })).toEqual([]);
    expect(checkEwaybillState({ pickingState: 'confirmed', isIncoming: true })).toEqual([
      'An E-waybill cannot be generated for a Waiting document.',
    ]);
  });

  test('the base move check comes before the picking check', () => {
    expect(
      checkEwaybillState({
        accountMoveState: 'draft',
        pickingState: 'draft',
        isIncoming: false,
      }),
    ).toEqual([
      'An E-waybill cannot be generated for a Draft move.',
      'An E-waybill cannot be generated for a Draft document.',
    ]);
  });
});

describe('resetToPendingDecision', () => {
  test('a picking e-waybill resets only from cancel or challan', () => {
    expect(resetToPendingDecision({ hasPicking: true, state: 'pending' })).toEqual({
      allowed: false,
      error: 'Only Delivery Challan and Cancelled E-waybill can be reset to pending.',
    });
    const values: ResetToPendingValues = {
      name: null,
      state: 'pending',
      cancelReason: null,
      cancelRemarks: null,
    };
    expect(resetToPendingDecision({ hasPicking: true, state: 'challan' })).toEqual({
      allowed: true,
      values,
    });
    expect(resetToPendingDecision({ hasPicking: true, state: 'cancel' })).toEqual({
      allowed: true,
      values,
    });
  });

  test('without a picking the base rule requires a cancelled e-waybill', () => {
    expect(resetToPendingDecision({ hasPicking: false, state: 'challan' })).toEqual({
      allowed: false,
      error: 'Only Cancelled E-waybill can be resent.',
    });
    expect(resetToPendingDecision({ hasPicking: false, state: 'cancel' }).allowed).toBe(true);
  });
});

describe('setToChallanDecision', () => {
  test('only a pending e-waybill becomes a challan', () => {
    expect(setToChallanDecision('pending')).toEqual({
      allowed: true,
      values: { state: 'challan' },
    });
    expect(setToChallanDecision('challan')).toEqual({
      allowed: false,
      error: 'The challan can only be generated in the Pending state.',
    });
    expect(setToChallanDecision('generated')).toEqual({
      allowed: false,
      error: 'The challan can only be generated in the Pending state.',
    });
  });
});

describe('printDecision', () => {
  test('a generated e-waybill prints through the base report', () => {
    expect(printDecision('generated')).toEqual({ kind: 'ewaybill' });
  });

  test('a challan prints the challan PDF', () => {
    expect(printDecision('challan')).toEqual({ kind: 'challan', documentLabel: 'Challan' });
  });

  test('a pending or cancelled e-waybill cannot print', () => {
    const error = 'Please generate the E-Waybill or mark the document as a Challan to print it.';
    expect(printDecision('pending')).toEqual({ kind: 'error', error });
    expect(printDecision('cancel')).toEqual({ kind: 'error', error });
  });
});
