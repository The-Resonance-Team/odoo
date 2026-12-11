// Pure part of the hr_holidays_attendance hr.leave extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_leave.py:9-20
// (pinned 67611077d3ee). The base _compute_display_name and the recordset
// write stay in the caller.

export interface TimeRuleLeaveDisplayNameValues {
  /** `time_rule_id`; null when the leave was not produced by a time rule. */
  readonly timeRuleId: bigint | null;
  /** `date_from`, a naive UTC datetime. */
  readonly dateFrom: Date | null;
  /** `date_to`, a naive UTC datetime. */
  readonly dateTo: Date | null;
  /** `work_entry_type_id.name`; null is Odoo's False. */
  readonly workEntryTypeName: string | null;
  /** The name the base compute produced. */
  readonly baseDisplayName: string;
}

/**
 * `_compute_display_name` (:9-20): a time-rule leave is named
 * `<type> <duration>`, e.g. `Overtime 1h30`; the duration drops the minutes
 * part when it is zero (`2h`). Other leaves keep the base name.
 */
export function computeTimeRuleLeaveDisplayName(values: TimeRuleLeaveDisplayNameValues): string {
  if (values.timeRuleId == null || !values.dateFrom || !values.dateTo) {
    return values.baseDisplayName;
  }
  const totalSeconds = Math.trunc((values.dateTo.getTime() - values.dateFrom.getTime()) / 1000);
  // Python divmod on the truncated int: floor hours, then floor minutes.
  const hours = Math.floor(totalSeconds / 3600);
  const remainder = totalSeconds - hours * 3600;
  const minutes = Math.floor(remainder / 60);
  const duration = minutes ? `${hours}h${String(minutes).padStart(2, '0')}` : `${hours}h`;
  // An f-string of Odoo's False renders 'False'; .strip() trims the join.
  return `${values.workEntryTypeName ?? 'False'} ${duration}`.trim();
}
