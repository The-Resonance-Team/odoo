// Pure ports of the hr_presence presence status computes.
// Source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned 67611077d3ee)
//   _compute_presence_state :145-161
// and odoo-old/addons/hr_presence/models/hr_employee_public.py:6-12, whose
// presence state is the delegation in
// odoo-old/addons/hr/models/hr_employee_public.py:165-166.

/** The `hr_presence_state` selection (hr/models/hr_employee.py:129-132). */
export type HrPresenceState = 'present' | 'absent' | 'out_of_working_hour';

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

export interface PresenceStateValues {
  /** The state `super()._compute_presence_state()` computed (login, attendance, leave). */
  readonly baseState: HrPresenceState;
  /** `employee.company_id.hr_presence_control_email`. */
  readonly controlEmail: boolean;
  /** `employee.company_id.hr_presence_control_ip`. */
  readonly controlIp: boolean;
  /** `env.company.hr_presence_last_compute_date`; null for Odoo's False. */
  readonly lastComputeDate: Date | null;
  /** `employee.id in self._get_employee_working_now()`. */
  readonly isWorkingNow: boolean;
  readonly emailSent: boolean;
  readonly ipConnected: boolean;
  readonly manuallySetPresent: boolean;
  /** `employee.is_absent` (leave based). */
  readonly isAbsent: boolean;
  /** `fields.Datetime.now()`, the naive UTC datetime. */
  readonly now: Date;
}

/**
 * `_compute_presence_state` (:145-161): with a presence control enabled, a
 * recently computed presence and an activity flag give `present`; otherwise
 * a working, absent employee without a flag is `absent`; the rest is
 * `out_of_working_hour`. Without a control the super() state is kept.
 *
 * Odoo compares only the day of the month of the last compute date and now
 * (`last_compute.day == now.day`), which this port keeps.
 */
export function computePresenceState(values: PresenceStateValues): HrPresenceState {
  if (!values.controlEmail && !values.controlIp) {
    return values.baseState;
  }
  const hasActivity = values.emailSent || values.ipConnected || values.manuallySetPresent;
  if (
    values.lastComputeDate &&
    values.isWorkingNow &&
    values.lastComputeDate.getUTCDate() === values.now.getUTCDate() &&
    hasActivity
  ) {
    return 'present';
  }
  if (values.isWorkingNow && values.isAbsent && !hasActivity) {
    return 'absent';
  }
  return 'out_of_working_hour';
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
