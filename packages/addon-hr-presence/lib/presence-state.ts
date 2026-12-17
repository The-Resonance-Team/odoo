// Pure ports of the hr_presence presence status values and the public
// employee delegation.
// Source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee): the hr_presence_state selection is
// odoo-old/addons/hr/models/hr_employee.py:129-132, and the public state is
// odoo-old/addons/hr/models/hr_employee_public.py:165-166, delegated from
// odoo-old/addons/hr_presence/models/hr_employee_public.py:6-12.
// The presence check and state compute are canonical in addon-hr-attendance
// (lib/presence.ts) and re-exported by index.ts (#369).

import type { HrPresenceState } from '@odoo/addon-hr-attendance';

/**
 * The selection labels, i.e. the display value of each state
 * (hr/models/hr_employee.py:129-132).
 */
export const HR_PRESENCE_STATE_LABELS: Readonly<Record<HrPresenceState, string>> = {
  present: 'Present',
  absent: 'Absent',
  out_of_working_hour: 'Off-Hours',
};

/** The display label of a presence state. */
export function presenceStateLabel(state: HrPresenceState): string {
  return HR_PRESENCE_STATE_LABELS[state];
}

/**
 * `hr.employee.public._compute_presence_state`
 * (hr/models/hr_employee_public.py:165-166):
 * `_compute_from_employee('hr_presence_state')` copies the employee value
 * (read in sudo) onto the public record sharing its id.
 */
export function computePublicPresenceState(employeeState: HrPresenceState): HrPresenceState {
  return employeeState;
}
