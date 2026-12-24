// Public entry point: pure ports of Odoo 20 pos_hr behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// records, computes/stores, controllers, views, assets and DML are not ported;
// docs/diff/pos_hr.md maps every method to ported, gap or out of scope.

export type { EmployeeRole, Id, UserRole } from './lib/types';
export { EMPLOYEE_ROLES } from './lib/types';

export type {
  EmployeeRoleInput,
  EmployeeRoleResult,
  ExclusiveRoleInput,
  PosEmployeeFilterInput,
  PosEmployeeLike,
  PosRoleField,
  PosSettingsRoleField,
} from './lib/roles';
export {
  POS_ROLE_FIELDS,
  POS_SETTINGS_ROLE_FIELDS,
  applyExclusiveRole,
  computeEmployeeRole,
  filterPosEmployees,
  hasEmployeeRole,
  uniqueIds,
} from './lib/roles';

export type {
  EmployeePermissionInput,
  EmployeePermissions,
  ParentPermissionValues,
} from './lib/permissions';
export {
  computeEmployeePermissions,
  resolveCashierUserId,
  selectLoggedCashier,
} from './lib/permissions';

export type {
  EmployeeDomainInput,
  ManagerGroupUser,
  PartnerWorkContactDomainInput,
  PosConfigWriteInput,
  PosConfigWritePlan,
} from './lib/config';
export {
  buildEmployeeDomain,
  buildPartnerWorkContactDomain,
  planPosConfigWrite,
  planSettingsCreateVals,
  resolveManagerEmployees,
  selectManagerEmployeeIdsForCompany,
} from './lib/config';

export type {
  EmployeeCleanupWriteVals,
  EmployeeConfigCleanup,
  EmployeePosConfigSnapshot,
  EmployeeUnlinkCheck,
} from './lib/employee-cleanup';
export {
  checkEmployeeUnlink,
  planEmployeeConfigCleanup,
  shouldSkipEmployeePosCleanup,
} from './lib/employee-cleanup';

export type {
  CashierEmployeeLike,
  EmployeeBarcodeLike,
  EmployeeCredentialSource,
  EmployeeLoadAccess,
  EmployeeLoadAccessInput,
  EmployeePinLike,
  HashedEmployeeCredentials,
} from './lib/access';
export {
  computeEmployeeLoadAccess,
  connectedCashierStorageKey,
  filterEmployeesByPin,
  findEmployeeByBarcode,
  hashCredentialValue,
  hashEmployeeCredentials,
  selectConnectedCashier,
  sha1Hex,
  verifyEmployeePin,
} from './lib/access';

export type {
  EmployeeAmountSummary,
  EmployeeMoveLine,
  EmployeePaymentAmount,
  NonCashPaymentGroup,
  OrderPaymentLike,
  PaymentMethodLike,
  PaymentMethodType,
  PosSessionLoadInput,
} from './lib/session';
export {
  aggregateMovesByEmployee,
  aggregatePaymentsAmountsByEmployee,
  cashInOutEmployeeId,
  cashMoveCashierName,
  computeLoggedEmployeeIds,
  filterClosedOrderPayments,
  groupNonCashPaymentsByMethod,
  loadPosSessionModels,
  selectDefaultCashMethodId,
  selectDefaultCashPayments,
} from './lib/session';

export type {
  CashierAvatarInput,
  CashierNameInput,
  CashInOutExtraParams,
  CashMovePartnerInput,
  ClosingAuthorityInput,
  OrderDetailField,
  PosLogCashierInput,
} from './lib/cashier';
export {
  DEFAULT_CASHIER_SELECTION_LIMIT,
  applyOrderDetailsEmployee,
  cashInOutExtraParams,
  computeCashierAvatar,
  computeCashierCssClass,
  computeCashierName,
  getDisplayableCashierOptions,
  hasClosingAuthority,
  hasMoreCashierOptions,
  posOrderCashierName,
  receiptCashierName,
  resolveCashMovePartnerId,
  resolvePosLogCashier,
} from './lib/cashier';

export {
  POS_HR_EMPLOYEE_FIELDS,
  POS_HR_UNIQUE_MODELS,
  appendProductTagField,
  extendUniquePosModels,
  loadHrEmployeePosFields,
  shouldForceLoadHrEmployeePosData,
} from './lib/data';

export type { MaskedPinInput, MaskedPinResult } from './lib/login';
export { applyMaskedPinInput, canProceedToBackend, loginBackButtonName } from './lib/login';

export type {
  CashierCandidateBranch,
  CashierCandidateInput,
  CashierCandidateLike,
  CashierCandidateResolution,
  CashierSelectionEvaluation,
  CashierSelectionEvaluationInput,
  CashierSwitchInput,
  EmployeeBufferWrite,
  LoggedCashierRef,
  LoginRedirectDecision,
  OrderEmployeeAssignment,
} from './lib/pos-store';
export {
  canEditPaymentForModule,
  canSwitchCashier,
  evaluateCashierSelection,
  planEmployeeBufferFlush,
  resolveCashierCandidates,
  resolveLoginRedirect,
  resolveNewLineOrderEmployeeAssignment,
  resolveNumpadModeAfterCashierChange,
  resolveOrderEmployeeAssignment,
  shouldClaimEmptyOrder,
  shouldShowOpeningControlForModule,
  syncAllOrdersContext,
} from './lib/pos-store';

export {
  DEFAULT_ADD_REPORT_PER_EMPLOYEE,
  applySingleEmployeeReportArgs,
  applySingleEmployeeReportName,
  computeWizardEmployeeIds,
  extendPosOrderReportGroupBy,
  extendPosOrderReportSelect,
  resolveWizardAddReportOnchange,
  shouldDisableAddReportPerEmployee,
  singleEmployeeReportDomain,
  wizardReportData,
} from './lib/reports';
