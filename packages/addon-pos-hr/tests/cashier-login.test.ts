import { describe, expect, test } from 'bun:test';

import {
  applyMaskedPinInput,
  applyOrderDetailsEmployee,
  canProceedToBackend,
  cashInOutExtraParams,
  computeCashierAvatar,
  computeCashierCssClass,
  computeCashierName,
  DEFAULT_CASHIER_SELECTION_LIMIT,
  getDisplayableCashierOptions,
  hasClosingAuthority,
  hasMoreCashierOptions,
  loginBackButtonName,
  posOrderCashierName,
  receiptCashierName,
  resolveCashMovePartnerId,
  resolvePosLogCashier,
} from '../index';

// Odoo 20 source: pos_order.py:12-27, pos_payment.py:9-16,
// pos_order_receipt.py, pos_order.js, cash_move_popup.js, closing_popup.js,
// cashier_name.js, cashier_selection_popup.js, order_details_dialog.js,
// login_screen.js. Odoo tests: test_frontend.py:173-193 (receipt cashier),
// static/tests/unit/components/navbar/cashier_name.test.js.

describe('cashier names', () => {
  test('_compute_cashier prefers employee name over user name', () => {
    expect(
      computeCashierName({
        hasEmployee: true,
        employeeName: 'Test Employee 3',
        userName: 'Pos User',
      }),
    ).toBe('Test Employee 3');
    expect(computeCashierName({ hasEmployee: false, userName: 'Pos User' })).toBe('Pos User');
    expect(computeCashierName({ hasEmployee: true, employeeName: null, userName: 'U' })).toBeNull();
  });

  test('_prepare_pos_log prefers current cashier employee, then session employee, then order cashier', () => {
    expect(
      resolvePosLogCashier({
        currentCashier: { name: 'Current' },
        sessionEmployee: { name: 'Session' },
        orderCashier: 'Order',
      }),
    ).toBe('Current');
    expect(
      resolvePosLogCashier({
        currentCashier: null,
        sessionEmployee: { name: 'Session' },
        orderCashier: 'Order',
      }),
    ).toBe('Session');
    expect(
      resolvePosLogCashier({ sessionEmployee: { name: null }, orderCashier: 'Order' }),
    ).toBeNull();
    expect(resolvePosLogCashier({ orderCashier: 'Order' })).toBe('Order');
  });

  test('receipt cashier uses the first word and falls back when absent', () => {
    expect(receiptCashierName('Test Employee 3', 'Parent')).toBe('Test');
    expect(receiptCashierName('', 'Parent')).toBe('Parent');
    expect(receiptCashierName(null, null)).toBeNull();
  });

  test('PosOrder.getCashierName uses the first word of the employee name', () => {
    expect(posOrderCashierName('Employee1', 'Parent')).toBe('Employee1');
    expect(posOrderCashierName('Test Employee 3', 'Parent')).toBe('Test');
    expect(posOrderCashierName(null, 'Parent')).toBe('Parent');
    expect(posOrderCashierName('', 'Parent')).toBe('Parent');
  });
});

describe('cash move popup helpers', () => {
  test('partnerId uses the cashier work contact with module_pos_hr', () => {
    expect(
      resolveCashMovePartnerId({
        modulePosHr: true,
        cashierWorkContactId: 3n,
        parentPartnerId: 9n,
      }),
    ).toBe(3n);
    expect(
      resolveCashMovePartnerId({
        modulePosHr: true,
        cashierWorkContactId: null,
        parentPartnerId: 9n,
      }),
    ).toBe(9n);
    expect(
      resolveCashMovePartnerId({
        modulePosHr: false,
        cashierWorkContactId: 3n,
        parentPartnerId: 9n,
      }),
    ).toBe(9n);
  });

  test('_getCashInOutExtraParams adds employee_id only with module_pos_hr', () => {
    expect(cashInOutExtraParams({ amount: 10 }, true, 2n)).toEqual({
      amount: 10,
      employee_id: 2n,
    });
    expect(cashInOutExtraParams({ amount: 10 }, false, 2n)).toEqual({ amount: 10 });
  });
});

describe('closing popup authority (hasUserAuthority)', () => {
  test('manager admin can close even when difference is not allowed', () => {
    expect(
      hasClosingAuthority({
        modulePosHr: true,
        cashierRole: 'manager',
        cashierUserRole: 'admin',
        allowedDifference: false,
        parentAuthority: false,
      }),
    ).toBe(true);
  });

  test('non-admin manager needs allowedDifference; other roles too', () => {
    expect(
      hasClosingAuthority({
        modulePosHr: true,
        cashierRole: 'manager',
        cashierUserRole: null,
        allowedDifference: false,
        parentAuthority: false,
      }),
    ).toBe(false);
    expect(
      hasClosingAuthority({
        modulePosHr: true,
        cashierRole: 'manager',
        cashierUserRole: null,
        allowedDifference: true,
        parentAuthority: false,
      }),
    ).toBe(true);
    expect(
      hasClosingAuthority({
        modulePosHr: true,
        cashierRole: 'cashier',
        cashierUserRole: 'admin',
        allowedDifference: false,
        parentAuthority: true,
      }),
    ).toBe(false);
  });

  test('without module_pos_hr the parent authority is returned', () => {
    expect(
      hasClosingAuthority({
        modulePosHr: false,
        cashierRole: 'cashier',
        allowedDifference: false,
        parentAuthority: true,
      }),
    ).toBe(true);
  });
});

describe('cashier name component and selection popup', () => {
  test('avatar URL and css class follow module_pos_hr', () => {
    expect(
      computeCashierAvatar({ modulePosHr: true, cashierId: 2n, parentAvatar: '/parent' }),
    ).toBe('/web/image/hr.employee.public/2/avatar_128');
    expect(
      computeCashierAvatar({ modulePosHr: true, cashierId: null, parentAvatar: '/parent' }),
    ).toBe('');
    expect(
      computeCashierAvatar({ modulePosHr: false, cashierId: 2n, parentAvatar: '/parent' }),
    ).toBe('/parent');
    expect(computeCashierCssClass(true, { parent: true })).toEqual({ oe_status: true });
    expect(computeCashierCssClass(false, { parent: true })).toEqual({ parent: true });
  });

  test('displayableOptions applies the default limit 5 and showAll', () => {
    const employees = [1, 2, 3, 4, 5, 6].map((value) => ({ id: BigInt(value) }));
    expect(DEFAULT_CASHIER_SELECTION_LIMIT).toBe(5);
    expect(getDisplayableCashierOptions(employees, false)).toHaveLength(5);
    expect(getDisplayableCashierOptions(employees, false, 1)).toEqual([{ id: 1n }]);
    expect(getDisplayableCashierOptions(employees, true, 1)).toHaveLength(6);
    expect(hasMoreCashierOptions(6, false)).toBe(true);
    expect(hasMoreCashierOptions(6, true)).toBe(false);
    expect(hasMoreCashierOptions(5, false)).toBe(false);
  });
});

describe('order details served_by', () => {
  test('updates served_by with the employee name and condition', () => {
    const fields: Array<{ id: string; value?: unknown; condition?: boolean }> = [
      { id: 'order_number', value: '001' },
      { id: 'served_by', value: 'User', condition: false },
    ];
    const result = applyOrderDetailsEmployee(fields, { name: 'Test Employee 3' });
    expect(result[0]).toBe(fields[0]);
    expect(result[1]).toEqual({
      id: 'served_by',
      value: 'Test Employee 3',
      condition: true,
    });
    expect(fields[1]).toEqual({ id: 'served_by', value: 'User', condition: false });
    expect(applyOrderDetailsEmployee(fields, null)).toEqual(fields);
    expect(applyOrderDetailsEmployee(fields, { name: null })[1]).toEqual({
      id: 'served_by',
      value: null,
      condition: false,
    });
  });
});

describe('login screen helpers', () => {
  test('maskedInput appends and truncates the PIN with bullets', () => {
    expect(applyMaskedPinInput({ pin: '12', inputValueLength: 2, data: '3' })).toEqual({
      pin: '123',
      maskedValue: '\u2022\u2022\u2022',
    });
    expect(applyMaskedPinInput({ pin: '123', inputValueLength: 2, data: null })).toEqual({
      pin: '12',
      maskedValue: '\u2022\u2022',
    });
    expect(applyMaskedPinInput({ pin: '', inputValueLength: 0, data: null })).toEqual({
      pin: '',
      maskedValue: '',
    });
  });

  test('back button label is Discard while entering a PIN with module_pos_hr', () => {
    expect(loginBackButtonName(true, true, 'Back')).toBe('Discard');
    expect(loginBackButtonName(false, true, 'Back')).toBe('Back');
    expect(loginBackButtonName(true, false, 'Back')).toBe('Back');
  });

  test('only the employee linked to the logged-in user can go to backend', () => {
    expect(canProceedToBackend({ userId: 7n }, 7n)).toBe(true);
    expect(canProceedToBackend({ userId: 8n }, 7n)).toBe(false);
    expect(canProceedToBackend(null, 7n)).toBe(false);
  });
});
