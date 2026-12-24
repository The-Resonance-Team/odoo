// Pure decisions of the hr_gamification messaging menu patch.
// Source: odoo-old/addons/hr_gamification/static/src/messaging_menu_patch.js
// (pinned 67611077d3ee)
//   onClickMessage   :15-21
//   openEmployeeView :28-56
// The ORM search, action service, read marking and menu close are the
// caller's.

import type { WindowAction } from './badge-user';
import type { OdooDomain } from './domain';

/** The thread model of a granted badge notification. */
export const BADGE_USER_THREAD_MODEL = 'gamification.badge.user';

/** `onClickMessage` (:16): badge notifications open the employee view. */
export function shouldOpenEmployeeBadgeView(threadModel: string | null | undefined): boolean {
  return threadModel === BADGE_USER_THREAD_MODEL;
}

export interface EmployeeSearchValues {
  /** `user.userId`. */
  readonly userId: number;
  /** `user.activeCompany.id`. */
  readonly companyId: number;
}

/**
 * The `searchRead` domain of `openEmployeeView` (:31-34). Odoo passes the
 * active company id (a number) as the `in` value, not a list.
 */
export function getEmployeeSearchDomain(values: EmployeeSearchValues): OdooDomain {
  return [
    ['user_id', '=', values.userId],
    ['company_id', 'in', values.companyId],
  ];
}

/** The searched fields of `openEmployeeView` (:35). */
export const EMPLOYEE_SEARCH_FIELDS = ['id'] as const;

/** `if (employeeId.length > 0)` then `employeeId[0].id` (:38, :43). */
export function selectEmployeeId(rows: readonly { readonly id: number }[]): number | null {
  return rows[0]?.id ?? null;
}

export interface EmployeeBadgeActionValues {
  readonly employeeId: number;
  /** `thread.id`. */
  readonly badgeUserId: number;
}

/** The action of `openEmployeeView` (:40-50). */
export function buildEmployeeBadgeAction(values: EmployeeBadgeActionValues): WindowAction {
  return {
    type: 'ir.actions.act_window',
    res_model: 'hr.employee.public',
    res_id: values.employeeId,
    views: [[false, 'form']],
    target: 'current',
    context: {
      open_badges_tab: true,
      user_badge_id: values.badgeUserId,
    },
  };
}
