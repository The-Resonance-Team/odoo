// Pure port of the hr_presence presence check.
// Source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned 67611077d3ee)
//   _check_presence :21-66
// The ORM searches and writes stay in the caller: the searched rows are
// inputs and the flag sets are outputs.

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
 * `_check_presence` (:21-66): an employee is IP-connected when one of their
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
