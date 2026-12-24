import { describe, expect, test } from 'bun:test';

import {
  canEditPaymentForModule,
  planEmployeeBufferFlush,
  resolveLoginRedirect,
  resolveNewLineOrderEmployeeAssignment,
  resolveNumpadModeAfterCashierChange,
  resolveOrderEmployeeAssignment,
  shouldClaimEmptyOrder,
  shouldShowOpeningControlForModule,
  syncAllOrdersContext,
} from '../index';

// Odoo 20 source: pos_store.js:40-235, order_payment_validation.js. Odoo tests:
// access_right_plugin.test.js, pos_store.test.js.

describe('pos store order and mode decisions', () => {
  test('price mode follows the active cashier price rights', () => {
    expect(resolveNumpadModeAfterCashierChange(true, 'price')).toBe('quantity');
    expect(resolveNumpadModeAfterCashierChange(false, 'price')).toBe('price');
    expect(resolveNumpadModeAfterCashierChange(true, 'quantity')).toBe('quantity');
  });

  test('empty order is claimed by the new cashier', () => {
    expect(shouldClaimEmptyOrder(0)).toBe(true);
    expect(shouldClaimEmptyOrder(1)).toBe(false);
  });

  test('createNewOrder/validateOrder assign the logged cashier with module_pos_hr', () => {
    expect(resolveOrderEmployeeAssignment(true, 2n)).toEqual({ assign: true, employeeId: 2n });
    expect(resolveOrderEmployeeAssignment(false, 2n)).toEqual({ assign: false, employeeId: null });
  });

  test('addLineToCurrentOrder assigns the logged hr.employee cashier only', () => {
    expect(
      resolveNewLineOrderEmployeeAssignment(true, { id: 2n, modelName: 'hr.employee' }),
    ).toEqual({ assign: true, employeeId: 2n });
    expect(resolveNewLineOrderEmployeeAssignment(true, { id: 2n, modelName: 'res.users' })).toEqual(
      { assign: false, employeeId: null },
    );
    expect(
      resolveNewLineOrderEmployeeAssignment(false, { id: 2n, modelName: 'hr.employee' }),
    ).toEqual({ assign: false, employeeId: null });
  });

  test('getSyncAllOrdersContext adds current_cashier_id when present', () => {
    expect(syncAllOrdersContext({ action: 'sync' }, 2n)).toEqual({
      action: 'sync',
      current_cashier_id: 2n,
    });
    expect(syncAllOrdersContext({ action: 'sync' }, null)).toEqual({ action: 'sync' });
  });

  test('opening control and payment edit gates', () => {
    expect(shouldShowOpeningControlForModule(true, true, true)).toBe(true);
    expect(shouldShowOpeningControlForModule(true, true, false)).toBe(false);
    expect(shouldShowOpeningControlForModule(false, true, false)).toBe(true);
    expect(canEditPaymentForModule(true, true, true)).toBe(true);
    expect(canEditPaymentForModule(true, true, false)).toBe(false);
    expect(canEditPaymentForModule(false, true, false)).toBe(true);
    expect(canEditPaymentForModule(true, false, true)).toBe(false);
  });

  test('handleUrlParams redirects to LoginScreen when locked with pos_hr', () => {
    expect(resolveLoginRedirect(true, false, 'ProductScreen')).toEqual({
      skipUrlParams: true,
      navigateTo: 'LoginScreen',
    });
    expect(resolveLoginRedirect(true, false, 'LoginScreen')).toEqual({
      skipUrlParams: true,
      navigateTo: null,
    });
    expect(resolveLoginRedirect(true, true, 'ProductScreen')).toEqual({
      skipUrlParams: false,
      navigateTo: null,
    });
    expect(resolveLoginRedirect(false, false, 'ProductScreen')).toEqual({
      skipUrlParams: false,
      navigateTo: null,
    });
  });

  test('online employee buffer flushes writes per buffered employee and clears', () => {
    expect(planEmployeeBufferFlush([2n, 3n], 10n)).toEqual({
      writes: [
        { model: 'pos.session', ids: [10n], values: { employee_id: 2n } },
        { model: 'pos.session', ids: [10n], values: { employee_id: 3n } },
      ],
      clearBuffer: true,
    });
    expect(planEmployeeBufferFlush([2n], null)).toEqual({ writes: [], clearBuffer: true });
  });
});
