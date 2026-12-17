// Pure ports of the hr_presence employee methods. This is the canonical
// presence port: addon-hr-presence (tier 5) re-exports it instead of keeping
// its own copy (#369).
// Source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee)
//   _check_presence         :22-66
//   _compute_presence_state :146-161
// The ORM searches and writes stay in the caller: company settings and the
// searched rows are inputs, the flags and the presence state are outputs.

/** The `hr_presence_state` selection (hr/models/hr_employee.py:129-132). */
export type HrPresenceState = 'present' | 'absent' | 'out_of_working_hour';

export interface PresenceCheckValues {
  /** The company employees, in recordset order. */
  readonly employeeIds: readonly number[];
  /** `company.hr_presence_control_ip`. */
  readonly controlIp: boolean;
  /** `company.hr_presence_control_ip_list`, the raw comma-separated string. */
  readonly ipList: string | null;
  /** `company.hr_presence_control_email`. */
  readonly controlEmail: boolean;
  /** `company.hr_presence_control_email_amount`. */
  readonly emailAmount: number;
  /** `res.users.log` IPs since midnight, by employee id (the ORM search). */
  readonly employeeIps: ReadonlyMap<number, readonly string[]>;
  /** `mail.message` count in [midnight, now], by employee id (the search_count). */
  readonly sentEmails: ReadonlyMap<number, number>;
}

export interface PresenceCheckResult {
  /** The employees whose `ip_connected` flag is set. */
  readonly ipConnected: readonly number[];
  /** The employees whose `email_sent` flag is set. */
  readonly emailSent: readonly number[];
  /** The employees left after both controls (`employees` at the end of Odoo's method). */
  readonly remaining: readonly number[];
}

/**
 * `_check_presence` (:22-66): an employee is IP-connected when one of their
 * logged IPs is in the configured list, and email-sent when their messages
 * reach the threshold. The controls run in that order on the employees left
 * by the previous one; each flag resets first in Odoo (the caller writes the
 * returned sets). `hr_presence_last_compute_date` is a write, out of scope.
 */
export function computePresenceCheck(values: PresenceCheckValues): PresenceCheckResult {
  let employees = [...values.employeeIds];

  let ipConnected: number[] = [];
  if (values.controlIp) {
    // ip_list.split(',') if ip_list else []: no trimming.
    const ipList = values.ipList ? values.ipList.split(',') : [];
    ipConnected = employees.filter((id) =>
      (values.employeeIps.get(id) ?? []).some((ip) => ipList.includes(ip)),
    );
    const connected = new Set(ipConnected);
    employees = employees.filter((id) => !connected.has(id));
  }

  let emailSent: number[] = [];
  if (values.controlEmail) {
    emailSent = employees.filter((id) => (values.sentEmails.get(id) ?? 0) >= values.emailAmount);
    const sent = new Set(emailSent);
    employees = employees.filter((id) => !sent.has(id));
  }

  return { ipConnected, emailSent, remaining: employees };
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
  /** `fields.Datetime.now()`, a naive UTC datetime. */
  readonly now: Date;
}

/**
 * `_compute_presence_state` (:146-161): with a presence control enabled, a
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
