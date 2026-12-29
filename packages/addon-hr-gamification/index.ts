// Public entry point: pure ports of Odoo 20 hr_gamification models, wizard
// and static decisions. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, access rules, views, assets and DML are
// not ported; docs/diff/hr_gamification.md maps every method.

export type { DomainLeaf, OdooDomain } from './lib/domain';

export type {
  BadgeEmployeeFormUrlValues,
  BadgeRecipientGroupValues,
  EditDeleteAccessValues,
  EmployeeRelatedUserValues,
  OpenBadgeActionValues,
  RecipientGroup,
  UserEmployee,
  WindowAction,
} from './lib/badge-user';
export {
  RECEIVED_BADGE_TITLE,
  VIEW_BADGE_TITLE,
  applyBadgeRecipientGroups,
  buildOpenBadgeAction,
  checkEmployeeRelatedUser,
  computeHasEditDeleteAccess,
  getAllowedUserEmployeeIds,
  getBadgeEmployeeFormUrl,
} from './lib/badge-user';

export {
  buildGrantedEmployeesAction,
  collectOwnerEmployeeIds,
  computeGrantedEmployeesCount,
} from './lib/badge';

export type { EmployeeBadgeDomainValues, EmployeeBadgeValues } from './lib/employee-badges';
export {
  computeEmployeeBadges,
  getEmployeeBadgeDomain,
  getEmployeeGoalDomain,
} from './lib/employee-badges';

export type {
  BadgeGrantInput,
  BadgeGrantRecipientValues,
  BadgeGrantValues,
  WizardEmployee,
} from './lib/badge-wizard';
export {
  buildBadgeGrantValues,
  checkBadgeGrantRecipient,
  computeWizardUserId,
} from './lib/badge-wizard';

export type { EmployeeBadgeActionValues, EmployeeSearchValues } from './lib/messaging-menu';
export {
  BADGE_USER_THREAD_MODEL,
  EMPLOYEE_SEARCH_FIELDS,
  buildEmployeeBadgeAction,
  getEmployeeSearchDomain,
  selectEmployeeId,
  shouldOpenEmployeeBadgeView,
} from './lib/messaging-menu';

export type { BadgeRecord, FormViewRecordContext, OpenBadgesTabValues } from './lib/form-view';
export {
  BADGE_HIGHLIGHT_CLASSES,
  BADGE_HIGHLIGHT_LIFT_CLASS,
  BADGE_HIGHLIGHT_LIFT_DURATION_MS,
  BADGES_TAB_NAME,
  BADGES_TAB_OPEN_DELAY_MS,
  findBadgeToHighlight,
  getBadgeDomSelector,
  getFormViewContextParams,
  shouldOpenBadgesTab,
} from './lib/form-view';
