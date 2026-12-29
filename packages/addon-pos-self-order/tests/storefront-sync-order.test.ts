import { describe, expect, test } from 'bun:test';

import {
  calculateOrderLineTotals,
  checkCartLineAvailability,
  computeCartTotalPriceAndTax,
  computePendingDeltas,
  getActiveSelfOrderingSnooze,
  handleErrorNotificationOutcome,
  planPendingComboConversion,
  planReapplyPendingDeltas,
  planResetTip,
  selectOrdersToRemoveByAccessTokens,
} from '../storefront';

describe('storefront sync, totals and errors', () => {
  test('pending deltas, reapply, snapshot, error and totals', () => {
    const line = { uuid: 'u1', qty: 3, isSynced: true };
    const changes = { u1: { qty: 1 } };
    const deltas = computePendingDeltas([line, { uuid: 'u2', qty: 2, isSynced: false }], changes);
    expect(deltas.size).toBe(1);
    expect(deltas.get('u1')).toBe(2);
    expect(
      planReapplyPendingDeltas({
        openOrderUuid: 'o',
        pendingDeltas: new Map([['u1', 1]]),
        lines: [
          { uuid: 'u1', qty: 4, orderUuid: 'o' },
          { uuid: 'u2', qty: 1, orderUuid: 'o' },
        ],
      }),
    ).toEqual({
      updates: [{ uuid: 'u1', qty: 5 }],
      removals: [],
      baselines: { u1: 4 },
    });
    expect(
      planReapplyPendingDeltas({
        openOrderUuid: 'o',
        pendingDeltas: new Map([['u1', -2]]),
        lines: [{ uuid: 'u1', qty: 1, orderUuid: 'o' }],
      }),
    ).toEqual({ updates: [], removals: ['u1'], baselines: {} });
    expect(
      planPendingComboConversion({
        concernedLinesQty: { a: 2, b: 5, c: 5 },
        lines: { a: { qty: 2 }, b: { qty: 3 } },
      }),
    ).toEqual({ updates: [], removals: ['a', 'b'] });
    expect(planResetTip({ hasTipLine: false, isSynced: false })).toBe('none');
    expect(planResetTip({ hasTipLine: true, isSynced: true })).toBe('zero_unit_price');
    expect(planResetTip({ hasTipLine: true, isSynced: false })).toBe('delete_line');
    expect(
      handleErrorNotificationOutcome({ kind: 'rpc', rpcName: 'werkzeug.exceptions.Unauthorized' }),
    ).toEqual({
      kind: 'notification',
      message: "You're not authorized to perform this action",
      type: 'danger',
      cleanOrders: true,
    });
    expect(
      handleErrorNotificationOutcome({
        kind: 'rpc',
        rpcName: 'odoo.exceptions.UserError',
        rpcMessage: 'Invalid quantity',
      }),
    ).toMatchObject({ message: 'Invalid quantity' });
    expect(handleErrorNotificationOutcome({ kind: 'connection' })).toEqual({
      kind: 'connection_popup',
    });
    const totals = calculateOrderLineTotals({
      changes: { a: { qty: 2 }, tip: { qty: 1 }, zero: { qty: 0 } },
      lines: {
        a: { uuid: 'a', qty: 2, productId: 1 },
        tip: { uuid: 'tip', qty: 1, isTipLine: true },
        zero: { uuid: 'zero', qty: 0 },
      },
      getPriceDetails: (_line, qty) => ({
        total_included: qty * 10,
        total_excluded: qty * 8,
        taxes_data: [{ tax_amount: qty * 2 }],
      }),
    });
    expect(totals).toEqual({ priceWithTax: 20, priceWithoutTax: 16, count: 2, tax: 4 });
    expect(
      checkCartLineAvailability({
        line: { uuid: 'x', qty: 1, productId: 2, productName: 'Cola', selfOrderAvailable: true },
        isCategoryAvailable: () => true,
      }),
    ).toEqual({ skip: false, available: true });
    expect(
      checkCartLineAvailability({
        line: {
          uuid: 'x',
          qty: 1,
          productId: 2,
          selfOrderAvailable: true,
          comboLineIds: [{ selfOrderAvailable: false, productName: 'Child' }],
        },
        isCategoryAvailable: () => true,
      }),
    ).toEqual({ skip: false, available: false, unavailableProductName: 'Child' });
    expect(
      computeCartTotalPriceAndTax({
        checkout: true,
        amountTaxes: 99,
        priceIncl: 999,
        orderLineNotSend: { priceWithTax: 100, tax: 10, count: 2 },
        orderLineSent: { priceWithTax: 50, tax: 5, count: 1 },
        tipPrice: { total_included: 15, taxes_data: [{ tax_amount: 2 }] },
      }),
    ).toEqual({ priceWithTax: 115, tax: 12 });
    expect(
      selectOrdersToRemoveByAccessTokens(
        [
          { id: 1, accessToken: 'a' },
          { id: 2, accessToken: 'b' },
        ],
        ['b'],
      ).map((order) => order.id),
    ).toEqual([2]);
    expect(getActiveSelfOrderingSnooze([{ type: 'self-ordering' }], null)!.type).toBe(
      'self-ordering',
    );
    expect(getActiveSelfOrderingSnooze([{ type: 'other' }], null, 'other')).toBeNull();
  });
});
