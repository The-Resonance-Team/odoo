// Pure ports of the hr_gamification extensions of gamification.badge.user.
// Source: odoo-old/addons/hr_gamification/models/gamification.py (pinned
// 67611077d3ee)
//   employee_id / has_edit_delete_access fields :12-13
//   _check_employee_related_user                :15-20
//   _compute_has_edit_delete_access             :22-25
//   action_open_badge                          :27-38
//   _notify_get_recipients_groups               :40-56
// The recordsets, searches, DML, translations and mail delivery stay with
// the caller.

import type { OdooDomain } from './domain';

/** A window action, the dictionary shape the badge methods return. */
export interface WindowAction {
  readonly type: 'ir.actions.act_window';
  readonly name?: string;
  readonly res_model: string;
  readonly res_id?: number;
  readonly target?: string;
  readonly view_mode?: string;
  readonly view_id?: number;
  readonly views?: ReadonlyArray<readonly [number | false, string]>;
  readonly context?: Readonly<Record<string, unknown>>;
  readonly domain?: OdooDomain;
}

export interface EditDeleteAccessValues {
  /** `self.env.user.has_group('hr.group_hr_user')`. */
  readonly isHrUser: boolean;
  /** `self.env.uid`. */
  readonly userId: number;
  /** `create_uid.id` of the badge user. */
  readonly createUid: number;
}

/**
 * `_compute_has_edit_delete_access` (:22-25): an HR officer may edit and
 * delete any badge user, anyone else only their own. The record rules of
 * security/ir.access.csv grant the same split.
 */
export function computeHasEditDeleteAccess(values: EditDeleteAccessValues): boolean {
  return values.isHrUser || values.userId === values.createUid;
}

/** An employee linked to the badge recipient user. */
export interface UserEmployee {
  readonly id: number;
  readonly companyId: number;
}

export interface EmployeeRelatedUserValues {
  /** `badge_user.employee_id.id`; null when the many2one is empty. */
  readonly employeeId: number | null;
  /** `badge_user.user_id.company_ids.ids`, the allowed_company_ids context. */
  readonly userCompanyIds: readonly number[];
  /** The employees linked to `badge_user.user_id`, before the company filter. */
  readonly userEmployees: readonly UserEmployee[];
}

/**
 * `employee_ids` is filtered by `env.companies`; the constraint sets
 * `allowed_company_ids` to every company of the user, so only employees of
 * those companies are allowed (:18-19).
 */
export function getAllowedUserEmployeeIds(values: EmployeeRelatedUserValues): number[] {
  return values.userEmployees
    .filter((employee) => values.userCompanyIds.includes(employee.companyId))
    .map((employee) => employee.id);
}

/**
 * `_check_employee_related_user` (:15-20): the selected employee must belong
 * to the selected user. Returns Odoo's message, or null when valid; the
 * ValidationError raise is the caller's.
 */
export function checkEmployeeRelatedUser(values: EmployeeRelatedUserValues): string | null {
  if (values.employeeId === null) return null;
  if (getAllowedUserEmployeeIds(values).includes(values.employeeId)) return null;
  return 'The selected employee does not correspond to the selected user.';
}

export interface OpenBadgeActionValues {
  readonly badgeUserId: number;
  /** `env.ref('hr_gamification.view_current_badge_form').id`. */
  readonly viewId: number;
  /** English source of `_('Received Badge')`; the caller translates. */
  readonly title?: string;
}

/** The English source title of `action_open_badge`. */
export const RECEIVED_BADGE_TITLE = 'Received Badge';

/** `action_open_badge` (:27-38), as the action dictionary it returns. */
export function buildOpenBadgeAction(values: OpenBadgeActionValues): WindowAction {
  return {
    name: values.title ?? RECEIVED_BADGE_TITLE,
    type: 'ir.actions.act_window',
    res_model: 'gamification.badge.user',
    res_id: values.badgeUserId,
    target: 'new',
    view_mode: 'form',
    view_id: values.viewId,
    context: { dialog_size: 'medium' },
  };
}

/** One `_notify_get_recipients_groups` entry: `(name, sequence, params)`. */
export type RecipientGroup = readonly [
  name: string,
  sequence: unknown,
  params: Readonly<Record<string, unknown>>,
];

export interface BadgeEmployeeFormUrlValues {
  /** `self.get_base_url()`. */
  readonly baseUrl: string;
  /** `self.employee_id.id`. */
  readonly employeeId: number;
  /** `self.id`. */
  readonly badgeUserId: number;
}

/** The employee form URL built at :47. */
export function getBadgeEmployeeFormUrl(values: BadgeEmployeeFormUrlValues): string {
  return `${values.baseUrl}/web#action=hr.hr_employee_public_action&id=${values.employeeId}&open_badges_tab=true&user_badge_id=${values.badgeUserId}`;
}

export interface BadgeRecipientGroupValues {
  /** `self.get_base_url()`. */
  readonly baseUrl: string;
  /** `self.employee_id.id`; null when the badge user has no employee. */
  readonly employeeId: number | null;
  /** `self.id`. */
  readonly badgeUserId: number;
  /** English source of `_('View Your Badge')`; the caller translates. */
  readonly buttonTitle?: string;
}

/** The English source button title of `_notify_get_recipients_groups`. */
export const VIEW_BADGE_TITLE = 'View Your Badge';

/**
 * `_notify_get_recipients_groups` (:40-56): on the `user` group, a badge user
 * with an employee gets a button to that employee's form; without one the
 * button is hidden. Returns new groups; the input is not mutated.
 */
export function applyBadgeRecipientGroups(
  groups: readonly RecipientGroup[],
  values: BadgeRecipientGroupValues,
): RecipientGroup[] {
  return groups.map((group): RecipientGroup => {
    if (group[0] !== 'user') return group;
    const [name, sequence, params] = group;
    if (values.employeeId === null) {
      return [name, sequence, { ...params, has_button_access: false }];
    }
    return [
      name,
      sequence,
      {
        ...params,
        button_access: {
          url: getBadgeEmployeeFormUrl({
            baseUrl: values.baseUrl,
            employeeId: values.employeeId,
            badgeUserId: values.badgeUserId,
          }),
          title: values.buttonTitle ?? VIEW_BADGE_TITLE,
        },
        has_button_access: true,
      },
    ];
  });
}
