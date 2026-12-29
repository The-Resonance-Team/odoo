// access_right_plugin role permission getters and cashier getters.
// Source: odoo-old/addons/pos_hr/static/src/app/plugins/access_right_plugin.js.

import { hasEmployeeRole } from './roles';
import type { EmployeeRole, Id } from './types';

export interface ParentPermissionValues {
  readonly hasProductCreationAccess?: boolean;
  readonly canGoToBackend?: boolean;
  readonly disablePartner?: boolean;
  readonly disableClickPayment?: boolean;
  readonly disableValidateOrder?: boolean;
  readonly disableToggleFavorite?: boolean;
  readonly disableLinediscount?: boolean;
  readonly disablePriceButton?: boolean;
  readonly disableToggleOrder?: boolean;
  readonly disableBackSpaceButton?: boolean;
  readonly canSwitchSign?: boolean;
  readonly showEditPlanButton?: boolean;
}

export interface EmployeePermissionInput {
  readonly modulePosHr: boolean;
  readonly role?: EmployeeRole | null;
  readonly cashierUserId?: Id | null;
  readonly sessionUserId?: Id | null;
  /** Values of the point_of_sale super getters the patch delegates to. */
  readonly parent?: ParentPermissionValues;
}

export interface EmployeePermissions {
  readonly employeeIsAdmin: boolean;
  readonly hasProductCreationAccess: boolean;
  readonly canGoToBackend: boolean;
  readonly canOpenRegister: boolean;
  readonly canCloseSession: boolean;
  readonly canPrintReport: boolean;
  readonly canSelectPrinter: boolean;
  readonly canAccessCustomerDisplay: boolean;
  readonly canInstallApp: boolean;
  readonly disablePartner: boolean;
  readonly canEditDetails: boolean;
  readonly disableClickPayment: boolean;
  readonly canSplitOrder: boolean;
  readonly disableValidateOrder: boolean;
  readonly canAccessButton: boolean;
  readonly canAccessProductFinancials: boolean;
  readonly disableToggleFavorite: boolean;
  readonly canAccessQuotation: boolean;
  readonly canAccessPricelist: boolean;
  readonly canAccessFiscalPosition: boolean;
  readonly canApplyDiscount: boolean;
  readonly canApplyPromoCode: boolean;
  readonly canApplyRewards: boolean;
  readonly canCashMove: boolean;
  readonly allowProductEdition: boolean;
  readonly canSortProducts: boolean;
  readonly disableLinediscount: boolean;
  readonly disablePriceButton: boolean;
  readonly canCancelOrder: boolean;
  readonly canDeleteOrder: boolean;
  readonly canShowPads: boolean;
  readonly canCreateBooking: boolean;
  readonly canEditBooking: boolean;
  readonly canDeleteBooking: boolean;
  readonly canAccessPaymentMethod: boolean;
  readonly canNegateQuantity: boolean;
  readonly canSnooze: boolean;
  readonly disableToggleOrder: boolean;
  readonly canClickOrderLine: boolean;
  readonly disableBackSpaceButton: boolean;
  readonly canSwitchSign: boolean;
  readonly showEditPlanButton: boolean;
  readonly canAccessDebugMode: boolean;
  readonly canAccessTotalDue: boolean;
  readonly canSwitchSelfAvailability: boolean;
}

/**
 * access_right_plugin.js role getters (:63-243). Each result mirrors the
 * patched getter with module_pos_hr enabled/disabled and plain parent values
 * instead of calling super.
 */
export function computeEmployeePermissions(input: EmployeePermissionInput): EmployeePermissions {
  const modulePosHr = input.modulePosHr;
  const role = input.role;
  const allowed = (roles: readonly EmployeeRole[]) => hasEmployeeRole(modulePosHr, role, roles);
  const parent = input.parent ?? {};
  const parentFlag = (key: keyof ParentPermissionValues) => Boolean(parent[key]);
  const employeeIsAdmin = role === 'manager';
  const parentProductCreation = parentFlag('hasProductCreationAccess');
  const canGoToBackend = modulePosHr
    ? input.cashierUserId !== null &&
      input.cashierUserId !== undefined &&
      input.cashierUserId === input.sessionUserId
    : parentFlag('canGoToBackend');
  const cashierOrManager: readonly EmployeeRole[] = ['manager', 'cashier'];
  const privileged: readonly EmployeeRole[] = ['manager', 'cashier', 'restrictive'];
  return {
    employeeIsAdmin,
    hasProductCreationAccess: modulePosHr
      ? employeeIsAdmin && parentProductCreation
      : parentProductCreation,
    canGoToBackend,
    canOpenRegister: allowed(['cashier', 'manager']),
    canCloseSession: allowed(['manager']),
    canPrintReport: allowed(['manager']),
    canSelectPrinter: allowed(privileged),
    canAccessCustomerDisplay: allowed(privileged),
    canInstallApp: allowed(['cashier', 'manager']),
    disablePartner: parentFlag('disablePartner') || !allowed(privileged),
    canEditDetails: allowed(['cashier', 'manager']),
    disableClickPayment: parentFlag('disableClickPayment') || !allowed(privileged),
    canSplitOrder: allowed(['cashier', 'manager']),
    disableValidateOrder: parentFlag('disableValidateOrder') || !allowed(privileged),
    canAccessButton: allowed(privileged),
    canAccessProductFinancials: allowed(cashierOrManager),
    disableToggleFavorite: parentFlag('disableToggleFavorite') || !allowed(cashierOrManager),
    canAccessQuotation: allowed(cashierOrManager),
    canAccessPricelist: allowed(cashierOrManager),
    canAccessFiscalPosition: allowed(cashierOrManager),
    canApplyDiscount: allowed(cashierOrManager),
    canApplyPromoCode: allowed(cashierOrManager),
    canApplyRewards: allowed(cashierOrManager),
    canCashMove: allowed(cashierOrManager),
    allowProductEdition: allowed(['manager']),
    canSortProducts: allowed(cashierOrManager),
    disableLinediscount: parentFlag('disableLinediscount') || !allowed(cashierOrManager),
    disablePriceButton: parentFlag('disablePriceButton') || !allowed(cashierOrManager),
    canCancelOrder: allowed(cashierOrManager),
    canDeleteOrder: allowed(cashierOrManager),
    canShowPads: allowed(cashierOrManager),
    canCreateBooking: allowed(cashierOrManager),
    canEditBooking: allowed(cashierOrManager),
    canDeleteBooking: allowed(cashierOrManager),
    canAccessPaymentMethod: allowed(cashierOrManager),
    canNegateQuantity: allowed(cashierOrManager),
    canSnooze: allowed(privileged),
    disableToggleOrder: parentFlag('disableToggleOrder') || !allowed(privileged),
    canClickOrderLine: allowed(cashierOrManager),
    disableBackSpaceButton: parentFlag('disableBackSpaceButton') || !allowed(privileged),
    canSwitchSign: parentFlag('canSwitchSign') && allowed(cashierOrManager),
    showEditPlanButton: parentFlag('showEditPlanButton') && allowed(['manager']),
    canAccessDebugMode: allowed(cashierOrManager),
    canAccessTotalDue: allowed(privileged),
    canSwitchSelfAvailability: allowed(cashierOrManager),
  };
}

/** access_right_plugin.cashierUserId (:78-83). */
export function resolveCashierUserId(
  modulePosHr: boolean,
  cashierUserId: Id | null | undefined,
  parentCashierUserId: Id | null | undefined,
): Id | null {
  if (modulePosHr) return cashierUserId ?? null;
  return parentCashierUserId ?? null;
}

/** access_right_plugin.loggedCashier (:72-77). */
export function selectLoggedCashier<T>(
  modulePosHr: boolean,
  cashier: T | null | undefined,
  parentLoggedCashier: T | null | undefined,
): T | null {
  return modulePosHr ? (cashier ?? null) : (parentLoggedCashier ?? null);
}
