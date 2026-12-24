import { describe, expect, test } from 'bun:test';

import {
  canEditPaymentForModule,
  canSwitchCashier,
  evaluateCashierSelection,
  planEmployeeBufferFlush,
  resolveCashierCandidates,
  resolveLoginRedirect,
  resolveNewLineOrderEmployeeAssignment,
  resolveNumpadModeAfterCashierChange,
  resolveOrderEmployeeAssignment,
  sha1Hex,
  shouldClaimEmptyOrder,
  shouldShowOpeningControlForModule,
  syncAllOrdersContext,
} from '../index';

// Odoo 20 source: pos_store.js, order_payment_validation.js,
// access_right_plugin_plugin tests. Odoo unit tests:
// access_right_plugin.test.js (selectCashier, disablePriceButton),
// pos_store.test.js (price mode, selectCashier list, opening control,
// handleUrlParams), models/pos_order.test.js.

const pin1234 = sha1Hex('1234');

describe('selectCashier candidate stage', () => {
  const employees = [
    { id: 2n, name: 'Admin', pinHash: pin1234 },
    { id: 3n, name: 'Employee1', pinHash: null },
  ];

  test('removes the current cashier before resolving candidates', () => {
    const result = resolveCashierCandidates({
      employees,
      currentCashierId: 2n,
      pin: false,
      list: false,
    });
    expect(result.branch).toBe('single');
    expect(result.employee?.id).toBe(3n);
  });

  test('selects the single employee matching a PIN', () => {
    const result = resolveCashierCandidates({
      employees,
      currentCashierId: 3n,
      pin: '1234',
      list: false,
    });
    expect(result.branch).toBe('single');
    expect(result.employee?.id).toBe(2n);
  });

  test('wrong PIN returns the wrong-pin branch', () => {
    const result = resolveCashierCandidates({
      employees,
      currentCashierId: 3n,
      pin: 'wrongpin',
      list: false,
    });
    expect(result.branch).toBe('wrong-pin');
    expect(result.employee).toBeNull();
  });

  test('empty employee list without PIN returns no-cashiers', () => {
    expect(
      resolveCashierCandidates({
        employees: [{ id: 2n, pinHash: pin1234 }],
        currentCashierId: 2n,
        pin: false,
        list: false,
      }).branch,
    ).toBe('no-cashiers');
  });

  test('list mode or several PIN matches open the selection list', () => {
    expect(resolveCashierCandidates({ employees, pin: false, list: true }).branch).toBe('list');
    const duplicates = [
      { id: 2n, pinHash: pin1234 },
      { id: 3n, pinHash: pin1234 },
    ];
    const result = resolveCashierCandidates({ employees: duplicates, pin: '1234', list: false });
    expect(result.branch).toBe('list');
    expect(result.matches.map((e) => e.id)).toEqual([2n, 3n]);
  });
});

describe('selectCashier final stage', () => {
  test('a PIN-protected employee requires a verified PIN prompt when no PIN was typed', () => {
    const employee = { id: 2n, pinHash: pin1234 };
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: false,
        employee,
        login: true,
        canLoginCashier: true,
      }),
    ).toEqual({
      allowed: false,
      setCashier: false,
      markLoggedIn: false,
      navigateToDefaultPage: false,
      notifyWrongPin: true,
    });
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: false,
        employee,
        pinPromptVerified: true,
        login: true,
        canLoginCashier: true,
      }).allowed,
    ).toBe(true);
  });

  test('login with correct PIN sets cashier and navigates only from LoginScreen', () => {
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: '1234',
        employee: { id: 2n, pinHash: pin1234 },
        login: true,
        canLoginCashier: true,
        currentScreen: 'LoginScreen',
      }),
    ).toEqual({
      allowed: true,
      setCashier: true,
      markLoggedIn: true,
      navigateToDefaultPage: true,
      notifyWrongPin: false,
    });
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: '1234',
        employee: { id: 2n, pinHash: pin1234 },
        login: true,
        canLoginCashier: true,
        currentScreen: 'ProductScreen',
      }).navigateToDefaultPage,
    ).toBe(false);
  });

  test('denied login and selection without login do not set the cashier', () => {
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: '1234',
        employee: { id: 2n, pinHash: pin1234 },
        login: true,
        canLoginCashier: false,
      }).allowed,
    ).toBe(false);
    expect(
      evaluateCashierSelection({
        modulePosHr: true,
        pin: '1234',
        employee: { id: 2n, pinHash: pin1234 },
        login: false,
        canLoginCashier: true,
      }),
    ).toEqual({
      allowed: true,
      setCashier: false,
      markLoggedIn: false,
      navigateToDefaultPage: false,
      notifyWrongPin: false,
    });
  });
});

describe('setCashierFromBadge conditions', () => {
  test('allows a different employee without PIN when login is allowed', () => {
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: false,
        hasPin: false,
        canLoginCashier: true,
      }),
    ).toBe(true);
  });

  test('requires changed cashier unless same is allowed, verified PIN, and login', () => {
    expect(canSwitchCashier({ hasEmployee: false, canLoginCashier: true })).toBe(false);
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: true,
        allowSameCashier: false,
        canLoginCashier: true,
      }),
    ).toBe(false);
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: true,
        allowSameCashier: true,
        canLoginCashier: true,
      }),
    ).toBe(true);
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: false,
        hasPin: true,
        needsPin: true,
        pinVerified: false,
        canLoginCashier: true,
      }),
    ).toBe(false);
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: false,
        hasPin: true,
        needsPin: true,
        pinVerified: true,
        canLoginCashier: true,
      }),
    ).toBe(true);
    expect(
      canSwitchCashier({
        hasEmployee: true,
        isSameCashier: false,
        hasPin: true,
        needsPin: false,
        canLoginCashier: true,
      }),
    ).toBe(true);
    expect(
      canSwitchCashier({ hasEmployee: true, isSameCashier: false, canLoginCashier: false }),
    ).toBe(false);
  });
});
