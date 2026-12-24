// Pure ports of the hr_gamification extension of gamification.badge.user.wizard.
// Source: odoo-old/addons/hr_gamification/wizard/gamification_badge_user_wizard.py
// (pinned 67611077d3ee)
//   employee_id / user_id fields :11-14
//   action_grant_badge          :15-27
//   _compute_user_id            :29-32
// The create, _send_badge and the stored field attributes are the caller's.

export interface BadgeGrantRecipientValues {
  /** `self.env.uid`. */
  readonly senderId: number;
  /** `self.user_id.id`. */
  readonly userId: number;
}

/**
 * `action_grant_badge`'s guard (:17-18): a user cannot send a badge to
 * themselves. Returns Odoo's message, or null when allowed; the UserError
 * raise is the caller's.
 */
export function checkBadgeGrantRecipient(values: BadgeGrantRecipientValues): string | null {
  return values.senderId === values.userId ? 'You can not send a badge to yourself.' : null;
}

export interface BadgeGrantInput {
  readonly userId: number;
  readonly senderId: number;
  readonly badgeId: number;
  /** `self.user_id.employee_id.id`; null when the user has no company employee. */
  readonly employeeId: number | null;
  /** `self.comment`; empty text as null. */
  readonly comment: string | null;
}

export interface BadgeGrantValues {
  readonly user_id: number;
  readonly sender_id: number;
  readonly badge_id: number;
  readonly employee_id: number | null;
  readonly comment: string | null;
}

/** The `gamification.badge.user` create values of `action_grant_badge` (:19-25). */
export function buildBadgeGrantValues(values: BadgeGrantInput): BadgeGrantValues {
  return {
    user_id: values.userId,
    sender_id: values.senderId,
    badge_id: values.badgeId,
    employee_id: values.employeeId,
    comment: values.comment,
  };
}

/** The wizard employee, as `_compute_user_id` reads it. */
export interface WizardEmployee {
  /** `employee_id.user_id.id`; null when empty. */
  readonly userId: number | null;
}

/**
 * `_compute_user_id` (:29-32): the wizard user is the employee's user; an
 * empty employee_id gives an empty user_id.
 */
export function computeWizardUserId(employee: WizardEmployee | null): number | null {
  return employee?.userId ?? null;
}
