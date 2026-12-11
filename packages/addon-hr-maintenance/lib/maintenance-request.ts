// Pure ports of the hr_maintenance extension of maintenance.request.
// Source: odoo-old/addons/hr_maintenance/models/equipment.py (pinned
// 67611077d3ee)
//   _default_employee_get   :98-99
//   _compute_owner          :105-111
//   create / write          :113-127
//   message_new             :129-140
// The ORM subscriptions, the searches and the create/write stay in the caller.

/** `_default_employee_get` (:98-99): the current user's employee. */
export function getDefaultEmployeeId(userEmployeeId: bigint | null): bigint | null {
  return userEmployeeId;
}

export interface RequestOwnerValues {
  readonly equipmentAssignTo: string | null;
  readonly employeeUserId: bigint | null;
}

/**
 * `_compute_owner` (:105-111): when the equipment is assigned to an employee,
 * the request owner is that employee's user; otherwise it is empty (Odoo
 * writes False).
 */
export function computeRequestOwnerUserId(values: RequestOwnerValues): bigint | null {
  return values.equipmentAssignTo === 'employee' ? values.employeeUserId : null;
}

/**
 * The `message_subscribe` of `create` and `write` (:113-127): the employee's
 * user partner is subscribed when there is one.
 */
export function getSubscribedPartnerIds(employeeUserIdPartnerId: bigint | null): readonly bigint[] {
  return employeeUserIdPartnerId === null ? [] : [employeeUserIdPartnerId];
}

export interface MessageNewEmployeeValues {
  /** `tools.email_normalize(msg_dict['from'], strict=False)`; null when none. */
  readonly authorEmail: string | null;
  /** Whether `res.users.search([('login', '=', email)], limit=1)` finds one. */
  readonly matchingUserExists: boolean;
  /** `env.user.employee_id` (Odoo uses the current user, not the author). */
  readonly currentUserEmployeeId: bigint | null;
}

/**
 * `message_new` (:129-140): only a normalized author email that matches a user
 * lets the current user's employee fill `custom_values['employee_id']` (the
 * first one). Null otherwise.
 */
export function getMessageNewEmployeeId(values: MessageNewEmployeeValues): bigint | null {
  if (values.authorEmail === null || !values.matchingUserExists) return null;
  return values.currentUserEmployeeId;
}
