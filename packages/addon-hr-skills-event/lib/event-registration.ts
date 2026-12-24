// Pure port of the hr_skills_event extension of event.event.
// Source: odoo-old/addons/hr_skills_event/models/event_event.py (pinned
// 67611077d3ee):
//   create :9-25
// The ORM create, the employee search and the registration create stay in the
// caller.

/** The context key the addon reads (`hr_skills_event_add_employee`). */
export const HR_SKILLS_EVENT_ADD_EMPLOYEE = 'hr_skills_event_add_employee';

/** The hr.employee values the create override reads. */
export interface OnsiteEmployee {
  readonly id: bigint;
  /** `work_contact_id`: the employee's partner, null when unset. */
  readonly workContactId: bigint | null;
}

/** One event just created, with the partners already registered to it. */
export interface OnsiteEvent {
  readonly id: bigint;
  /** `registration_ids.partner_id` ids. */
  readonly registrationPartnerIds: readonly bigint[];
}

/** `event.registration` create values. */
export interface OnsiteRegistrationValues {
  readonly partner_id: bigint;
  readonly event_id: bigint;
}

export interface OnsiteRegistrationInput {
  /** `hr_skills_event_add_employee` in the context, truthy or not. */
  readonly addEmployee: boolean;
  /** `default_employee_id` from the context, null when absent. */
  readonly defaultEmployeeId: bigint | null;
  /** `env.user.employee_id.id`, null when the user has no employee. */
  readonly currentUserEmployeeId: bigint | null;
  /** The hr.employee rows the search can see. */
  readonly employees: readonly OnsiteEmployee[];
  /** The events returned by `super().create(vals_list)`, in order. */
  readonly events: readonly OnsiteEvent[];
}

/**
 * `create` (:9-25) after the `super()` call: when the context flag is set,
 * the employee named by `default_employee_id` (or else the current user's
 * employee) is registered as an attendee of every new event it is not
 * registered to yet. The employee is only found when it has a work contact:
 * the search is `[('id', '=', employee_id), ('work_contact_id', '!=', False)]`
 * with `limit=1` (:18). Odoo `False` is null.
 */
export function planOnsiteRegistrations(
  input: OnsiteRegistrationInput,
): OnsiteRegistrationValues[] {
  if (!input.addEmployee) {
    return [];
  }
  // `context.get('default_employee_id') or env.user.employee_id.id` (:17):
  // Python `or`, so an unset (or zero) default falls back to the user's.
  const employeeId = input.defaultEmployeeId
    ? input.defaultEmployeeId
    : input.currentUserEmployeeId;
  if (!employeeId) {
    return [];
  }
  const employee = input.employees.find(
    (candidate) => candidate.id === employeeId && candidate.workContactId !== null,
  );
  if (!employee || employee.workContactId === null) {
    return [];
  }
  const partnerId = employee.workContactId;
  const values: OnsiteRegistrationValues[] = [];
  for (const event of input.events) {
    if (!event.registrationPartnerIds.includes(partnerId)) {
      values.push({ partner_id: partnerId, event_id: event.id });
    }
  }
  return values;
}
