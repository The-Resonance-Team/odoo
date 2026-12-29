// Pure ports of the two event search domains the addon declares.
// Sources (pinned 67611077d3ee):
//   hr_resume_line.py:12    event_id field domain
//   event_event_views.xml:8 event_training_onsite_action domain
// The domains are values: the ORM search and the action record stay in the
// caller. The predicates spell out the same decisions for plain values.

import type { EventDomain } from '@odoo/addon-event';

/** The domain of `event_training_onsite_action` (event_event_views.xml:8). */
export const ONSITE_EVENT_ACTION_DOMAIN: EventDomain = [
  ['registration_ids', 'any', [['partner_id.employee', '=', true]]],
];

/**
 * The `event_id` field domain (hr_resume_line.py:12) for one resume line:
 * Odoo resolves `employee_id` from the record (a required field), the port
 * takes it as an argument.
 */
export function resumeLineEventDomain(employeeId: bigint): EventDomain {
  return [['registration_ids', 'any', [['partner_id.employee_ids', '=', employeeId]]]];
}

/** The registration partner as the two domains see it. */
export interface RegistrationPartnerEmployees {
  /**
   * `partner_id.employee_ids` ids; `partner_id.employee` is true exactly when
   * this list is not empty (addons/hr/models/res_partner.py:12-16,69-75).
   */
  readonly partnerEmployeeIds: readonly bigint[];
}

/**
 * Semantics of `ONSITE_EVENT_ACTION_DOMAIN`: at least one registration whose
 * partner is an employee contact (`partner_id.employee = True`).
 * Odoo test: test_onsite_event_created_from_action (:35-39).
 */
export function isOnsiteEvent(registrations: readonly RegistrationPartnerEmployees[]): boolean {
  return registrations.some((registration) => registration.partnerEmployeeIds.length > 0);
}

/**
 * Semantics of `resumeLineEventDomain`: at least one registration whose
 * partner is the employee's work contact
 * (`partner_id.employee_ids = employee_id`).
 */
export function isOnsiteEventForEmployee(
  registrations: readonly RegistrationPartnerEmployees[],
  employeeId: bigint,
): boolean {
  return registrations.some((registration) => registration.partnerEmployeeIds.includes(employeeId));
}
