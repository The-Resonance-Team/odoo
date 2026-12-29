import { describe, expect, test } from 'bun:test';

import {
  aggregateMovesByEmployee,
  aggregatePaymentsAmountsByEmployee,
  cashInOutEmployeeId,
  cashMoveCashierName,
  computeEmployeeLoadAccess,
  computeLoggedEmployeeIds,
  connectedCashierStorageKey,
  filterClosedOrderPayments,
  filterEmployeesByPin,
  findEmployeeByBarcode,
  groupNonCashPaymentsByMethod,
  hashCredentialValue,
  hashEmployeeCredentials,
  loadPosSessionModels,
  selectConnectedCashier,
  selectDefaultCashMethodId,
  selectDefaultCashPayments,
  sha1Hex,
  verifyEmployeePin,
} from '../index';

// Odoo 20 source: hr_employee.py:31-77, pos_session.py:23-102,
// access_right_plugin.js:11-93.

describe('credentials and PIN/barcode lookup', () => {
  test('sha1Hex and hashCredentialValue use lowercase SHA-1 hex', () => {
    expect(sha1Hex('1234')).toBe('7110eda4d09e062aa5e4a390b0a572ac0d2c0220');
    expect(hashCredentialValue('1234')).toBe('7110eda4d09e062aa5e4a390b0a572ac0d2c0220');
    expect(hashCredentialValue(null)).toBeNull();
    expect(hashCredentialValue('')).toBeNull();
  });

  test('hashEmployeeCredentials hashes each barcode and pin', () => {
    expect(
      hashEmployeeCredentials([
        { id: 2n, barcode: '041222', pin: '1234' },
        { id: 3n, barcode: null, pin: '1234' },
      ]),
    ).toEqual([
      {
        id: 2n,
        barcode: sha1Hex('041222'),
        pin: sha1Hex('1234'),
      },
      { id: 3n, barcode: null, pin: sha1Hex('1234') },
    ]);
  });

  test('verifyEmployeePin matches the hashed pin and rejects empty input', () => {
    const pinHash = sha1Hex('1234');
    expect(verifyEmployeePin(pinHash, '1234')).toBe(true);
    expect(verifyEmployeePin(pinHash, 'wrongpin')).toBe(false);
    expect(verifyEmployeePin(pinHash, '')).toBe(false);
    expect(verifyEmployeePin(null, '1234')).toBe(false);
  });

  test('filterEmployeesByPin returns all without a code and matches a code hash', () => {
    const employees = [
      { id: 2n, pinHash: sha1Hex('1234') },
      { id: 3n, pinHash: null },
    ];
    expect(filterEmployeesByPin(employees, '')).toEqual(employees);
    expect(filterEmployeesByPin(employees, '1234').map((e) => e.id)).toEqual([2n]);
    expect(filterEmployeesByPin(employees, 'wrongpin')).toEqual([]);
  });

  test('findEmployeeByBarcode matches the hashed badge code', () => {
    const employees = [{ id: 2n, barcodeHash: sha1Hex('041222') }];
    expect(findEmployeeByBarcode(employees, '041222')?.id).toBe(2n);
    expect(findEmployeeByBarcode(employees, '000000')).toBeUndefined();
  });

  test('computeEmployeeLoadAccess resolves role and hashes credentials', () => {
    expect(
      computeEmployeeLoadAccess({
        employeeId: 2n,
        managerUserEmployeeIds: [2n],
        cashierEmployeeIds: [2n],
        barcode: '041222',
        pin: '1234',
      }),
    ).toEqual({
      role: 'manager',
      userRole: 'admin',
      barcodeHash: sha1Hex('041222'),
      pinHash: sha1Hex('1234'),
    });
    expect(computeEmployeeLoadAccess({ employeeId: 9n })).toEqual({
      role: 'none',
      userRole: null,
      barcodeHash: null,
      pinHash: null,
    });
  });

  test('connected cashier storage key and stored employee selection', () => {
    const employees = [{ id: 2n }, { id: 3n }];
    expect(connectedCashierStorageKey(1n)).toBe('connected_cashier_1');
    expect(selectConnectedCashier('2', employees)?.id).toBe(2n);
    expect(selectConnectedCashier(3, employees)?.id).toBe(3n);
    expect(selectConnectedCashier('0', employees)).toBeNull();
    expect(selectConnectedCashier(null, employees)).toBeNull();
    expect(selectConnectedCashier('99', employees)).toBeNull();
  });
});

describe('pos.session helpers', () => {
  test('_load_pos_data_models appends hr.employee when module_pos_hr is on', () => {
    expect(loadPosSessionModels({ baseModels: ['pos.session'], modulePosHr: true })).toEqual([
      'pos.session',
      'hr.employee',
    ]);
    expect(loadPosSessionModels({ baseModels: ['pos.session'], modulePosHr: false })).toEqual([
      'pos.session',
    ]);
  });

  test('_compute_logged_employee_ids adds the employee once', () => {
    expect(computeLoggedEmployeeIds([2n], 3n)).toEqual([2n, 3n]);
    expect(computeLoggedEmployeeIds([2n, 3n], 3n)).toEqual([2n, 3n]);
    expect(computeLoggedEmployeeIds([2n], null)).toEqual([2n]);
  });

  test('_aggregate_payments_amounts_by_employee groups and sorts others last', () => {
    expect(
      aggregatePaymentsAmountsByEmployee(
        [
          { employeeId: 4n, employeeName: 'Zoe', amount: 10 },
          { employeeId: null, employeeName: null, amount: 5 },
          { employeeId: 2n, employeeName: 'Administrator', amount: 7 },
          { employeeId: 4n, employeeName: 'Zoe', amount: 2.5 },
          { employeeId: null, employeeName: null, amount: 1 },
        ],
        'Others',
      ),
    ).toEqual([
      { id: 2n, name: 'Administrator', amount: 7 },
      { id: 4n, name: 'Zoe', amount: 12.5 },
      { id: 'others', name: 'Others', amount: 6 },
    ]);
  });

  test('_aggregate_moves_by_employee sums per employee and sorts by -amount', () => {
    expect(
      aggregateMovesByEmployee([
        { employeeId: 2n, employeeName: 'Admin', amount: 10 },
        { employeeId: 3n, employeeName: 'Employee1', amount: 25 },
        { employeeId: 2n, employeeName: 'Admin', amount: 20 },
      ]),
    ).toEqual([
      { id: 2n, name: 'Admin', amount: 30 },
      { id: 3n, name: 'Employee1', amount: 25 },
    ]);
  });

  test('get_closing_control_data payment method selection', () => {
    const methods = [
      { id: 1n, type: 'bank' },
      { id: 2n, type: 'cash' },
      { id: 3n, type: 'pay_later' },
    ];
    expect(selectDefaultCashMethodId(methods)).toBe(2n);
    expect(selectDefaultCashMethodId([{ id: 1n, type: 'bank' }])).toBeNull();
    const payments = [
      { id: 11n, paymentMethodId: 2n, paymentMethodType: 'cash' },
      { id: 12n, paymentMethodId: 1n, paymentMethodType: 'bank' },
      { id: 13n, paymentMethodId: 3n, paymentMethodType: 'pay_later' },
    ] as const;
    const filtered = filterClosedOrderPayments(payments);
    expect(filtered.map((p) => p.id)).toEqual([11n, 12n]);
    expect(selectDefaultCashPayments(filtered, 2n).map((p) => p.id)).toEqual([11n]);
    expect(selectDefaultCashPayments(filtered, null)).toEqual([]);
    const groups = groupNonCashPaymentsByMethod(methods, payments, 2n);
    expect(groups.map((g) => g.paymentMethodId)).toEqual([1n, 3n]);
    expect(groups[0].payments.map((p) => p.id)).toEqual([12n]);
    expect(groups[1].payments.map((p) => p.id)).toEqual([13n]);
  });

  test('cash move cashier name falls back and cash-in-out employee is truthy only', () => {
    expect(cashMoveCashierName('Test Employee', 'Parent')).toBe('Test Employee');
    expect(cashMoveCashierName('', 'Parent')).toBe('Parent');
    expect(cashMoveCashierName(null, null)).toBeNull();
    expect(cashInOutEmployeeId({ employee_id: 4n })).toBe(4n);
    expect(cashInOutEmployeeId({})).toBeNull();
  });
});
