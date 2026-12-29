import { describe, expect, test } from 'bun:test';

import {
  computeEmployeePermissions,
  EMPLOYEE_ROLES,
  resolveCashierUserId,
  selectLoggedCashier,
} from '../index';

// Odoo 20 source: access_right_plugin.js:63-243. Odoo tests:
// static/tests/unit/services/access_right_plugin.test.js.

describe('computeEmployeePermissions (access_right_plugin getters)', () => {
  const roleAccess = (
    role: (typeof EMPLOYEE_ROLES)[number],
    getter: keyof ReturnType<typeof computeEmployeePermissions>,
  ) => computeEmployeePermissions({ modulePosHr: true, role })[getter];

  test('role-gated getters match expectRoleAccess expectations', () => {
    const cases: Array<{
      getter: keyof ReturnType<typeof computeEmployeePermissions>;
      allowed: readonly string[];
    }> = [
      { getter: 'canApplyDiscount', allowed: ['cashier', 'manager'] },
      { getter: 'canAccessProductFinancials', allowed: ['cashier', 'manager'] },
      { getter: 'canAccessTotalDue', allowed: ['restrictive', 'cashier', 'manager'] },
      { getter: 'canSnooze', allowed: ['restrictive', 'cashier', 'manager'] },
      { getter: 'allowProductEdition', allowed: ['manager'] },
      { getter: 'canOpenRegister', allowed: ['cashier', 'manager'] },
      { getter: 'canCloseSession', allowed: ['manager'] },
      { getter: 'canPrintReport', allowed: ['manager'] },
      { getter: 'canCashMove', allowed: ['cashier', 'manager'] },
    ];
    for (const { getter, allowed } of cases) {
      for (const role of EMPLOYEE_ROLES) {
        expect(roleAccess(role, getter)).toBe(allowed.includes(role));
      }
    }
  });

  test('every role getter follows its allowed role list', () => {
    const cashierOrManager = ['cashier', 'manager'];
    const privileged = ['restrictive', 'cashier', 'manager'];
    const getters: Array<[keyof ReturnType<typeof computeEmployeePermissions>, readonly string[]]> =
      [
        ['canOpenRegister', cashierOrManager],
        ['canCloseSession', ['manager']],
        ['canPrintReport', ['manager']],
        ['canSelectPrinter', privileged],
        ['canAccessCustomerDisplay', privileged],
        ['canInstallApp', cashierOrManager],
        ['canEditDetails', cashierOrManager],
        ['canSplitOrder', cashierOrManager],
        ['canAccessButton', privileged],
        ['canAccessProductFinancials', cashierOrManager],
        ['canAccessQuotation', cashierOrManager],
        ['canAccessPricelist', cashierOrManager],
        ['canAccessFiscalPosition', cashierOrManager],
        ['canApplyDiscount', cashierOrManager],
        ['canApplyPromoCode', cashierOrManager],
        ['canApplyRewards', cashierOrManager],
        ['canCashMove', cashierOrManager],
        ['allowProductEdition', ['manager']],
        ['canSortProducts', cashierOrManager],
        ['canCancelOrder', cashierOrManager],
        ['canDeleteOrder', cashierOrManager],
        ['canShowPads', cashierOrManager],
        ['canCreateBooking', cashierOrManager],
        ['canEditBooking', cashierOrManager],
        ['canDeleteBooking', cashierOrManager],
        ['canAccessPaymentMethod', cashierOrManager],
        ['canNegateQuantity', cashierOrManager],
        ['canSnooze', privileged],
        ['canClickOrderLine', cashierOrManager],
        ['canAccessDebugMode', cashierOrManager],
        ['canAccessTotalDue', privileged],
        ['canSwitchSelfAvailability', cashierOrManager],
      ];
    for (const [getter, allowed] of getters) {
      for (const role of EMPLOYEE_ROLES) {
        expect(roleAccess(role, getter)).toBe(allowed.includes(role));
      }
    }
  });

  test('every disable* getter follows the denied role and parent flag', () => {
    const privileged = ['restrictive', 'cashier', 'manager'];
    const cashierOrManager = ['cashier', 'manager'];
    const getters: Array<
      [keyof ReturnType<typeof computeEmployeePermissions>, readonly string[], string]
    > = [
      ['disablePartner', privileged, 'disablePartner'],
      ['disableClickPayment', privileged, 'disableClickPayment'],
      ['disableValidateOrder', privileged, 'disableValidateOrder'],
      ['disableToggleFavorite', cashierOrManager, 'disableToggleFavorite'],
      ['disableLinediscount', cashierOrManager, 'disableLinediscount'],
      ['disablePriceButton', cashierOrManager, 'disablePriceButton'],
      ['disableToggleOrder', privileged, 'disableToggleOrder'],
      ['disableBackSpaceButton', privileged, 'disableBackSpaceButton'],
    ];
    for (const [getter, allowed, parentKey] of getters) {
      for (const role of EMPLOYEE_ROLES) {
        expect(roleAccess(role, getter)).toBe(!allowed.includes(role));
      }
      const parentFlag = computeEmployeePermissions({
        modulePosHr: true,
        role: 'manager',
        parent: { [parentKey]: true },
      });
      expect(parentFlag[getter]).toBe(true);
    }
  });

  test('disable* getters OR the parent flag with the denied role', () => {
    for (const role of EMPLOYEE_ROLES) {
      const permissions = computeEmployeePermissions({
        modulePosHr: true,
        role,
        parent: { disablePartner: false, disableBackSpaceButton: false },
      });
      expect(permissions.disablePartner).toBe(role === 'supervised');
      expect(permissions.disableBackSpaceButton).toBe(role === 'supervised');
      const parentDisabled = computeEmployeePermissions({
        modulePosHr: true,
        role: 'manager',
        parent: { disablePartner: true, disablePriceButton: true },
      });
      expect(parentDisabled.disablePartner).toBe(true);
      expect(parentDisabled.disablePriceButton).toBe(true);
    }
  });

  test('disablePriceButton is false for cashier/manager with manual price off', () => {
    expect(
      computeEmployeePermissions({
        modulePosHr: true,
        role: 'cashier',
        parent: { disablePriceButton: false },
      }).disablePriceButton,
    ).toBe(false);
    expect(
      computeEmployeePermissions({
        modulePosHr: true,
        role: 'manager',
        parent: { disablePriceButton: true },
      }).disablePriceButton,
    ).toBe(true);
  });

  test('canSwitchSign requires the parent flag and cashier/manager', () => {
    for (const role of EMPLOYEE_ROLES) {
      expect(
        computeEmployeePermissions({
          modulePosHr: true,
          role,
          parent: { canSwitchSign: true },
        }).canSwitchSign,
      ).toBe(role === 'cashier' || role === 'manager');
      expect(
        computeEmployeePermissions({
          modulePosHr: true,
          role,
          parent: { canSwitchSign: false },
        }).canSwitchSign,
      ).toBe(false);
    }
  });

  test('hasProductCreationAccess needs admin manager and parent access', () => {
    const manager = computeEmployeePermissions({
      modulePosHr: true,
      role: 'manager',
      parent: { hasProductCreationAccess: true },
    });
    expect(manager.hasProductCreationAccess).toBe(true);
    const cashier = computeEmployeePermissions({
      modulePosHr: true,
      role: 'cashier',
      parent: { hasProductCreationAccess: true },
    });
    expect(cashier.hasProductCreationAccess).toBe(false);
    const off = computeEmployeePermissions({
      modulePosHr: false,
      role: 'cashier',
      parent: { hasProductCreationAccess: true },
    });
    expect(off.hasProductCreationAccess).toBe(true);
  });

  test('canGoToBackend matches the cashier user with the session user', () => {
    expect(
      computeEmployeePermissions({
        modulePosHr: true,
        role: 'supervised',
        cashierUserId: 7n,
        sessionUserId: 7n,
      }).canGoToBackend,
    ).toBe(true);
    expect(
      computeEmployeePermissions({
        modulePosHr: true,
        role: 'manager',
        cashierUserId: 7n,
        sessionUserId: 8n,
      }).canGoToBackend,
    ).toBe(false);
    expect(
      computeEmployeePermissions({
        modulePosHr: false,
        role: 'none',
        parent: { canGoToBackend: true },
      }).canGoToBackend,
    ).toBe(true);
  });

  test('employeeIsAdmin is role manager and loggedCashier/cashierUserId follow module', () => {
    expect(computeEmployeePermissions({ modulePosHr: true, role: 'manager' }).employeeIsAdmin).toBe(
      true,
    );
    expect(computeEmployeePermissions({ modulePosHr: true, role: 'cashier' }).employeeIsAdmin).toBe(
      false,
    );
    expect(selectLoggedCashier(true, 'cashier', 'parent')).toBe('cashier');
    expect(selectLoggedCashier(false, 'cashier', 'parent')).toBe('parent');
    expect(resolveCashierUserId(true, null, 5n)).toBeNull();
    expect(resolveCashierUserId(false, 4n, 5n)).toBe(5n);
  });
});
