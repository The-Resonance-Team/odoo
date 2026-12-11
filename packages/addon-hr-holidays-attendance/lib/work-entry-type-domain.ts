// Pure work-entry-type domains of hr_holidays_attendance.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_attendance.py:15-16
// and res_company.py:9-11 (pinned 67611077d3ee).
// Domains are Odoo's flat AND form, as in addon-hr-attendance.

import { getWorkEntryTypeDomain } from '@odoo/addon-hr-attendance';
import type { WorkEntryTypeDomain, WorkEntryTypeDomainValues } from '@odoo/addon-hr-attendance';

/**
 * `hr.attendance._get_work_entry_type_domain` (hr_attendance.py:15-16): the
 * base working-time domain restricted to types that require no allocation,
 * since an allocated type is time off, not a time type an attendance can use.
 */
export function getAttendanceWorkEntryTypeDomain(
  values: WorkEntryTypeDomainValues = {},
): WorkEntryTypeDomain {
  return [...getWorkEntryTypeDomain(values), ['requires_allocation', '=', false]];
}

/**
 * The field domain of `res.company.attendance_work_entry_type_id`
 * (res_company.py:9-11): a working-time type that requires no allocation.
 */
export const COMPANY_ATTENDANCE_WORK_ENTRY_TYPE_DOMAIN: WorkEntryTypeDomain = [
  ['requires_allocation', '=', false],
  ['count_as', '=', 'working_time'],
];
