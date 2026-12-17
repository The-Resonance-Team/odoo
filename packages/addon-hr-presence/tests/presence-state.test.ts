import { describe, expect, test } from 'bun:test';
import {
  computePublicPresenceState,
  HR_PRESENCE_STATE_LABELS,
  presenceStateLabel,
} from '@odoo/addon-hr-presence';

// Odoo 20 source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee). hr_presence ships no tests; the state values also appear in
// odoo-old/addons/hr/tests/test_hr_employee.py:906-955
// (test_presence_state_groupby) and
// odoo-old/addons/hr_attendance/tests/test_hr_attendance_process.py:61-71.
// The state compute itself is canonical in addon-hr-attendance and covered by
// packages/addon-hr-attendance/tests/presence.test.ts (#369).

describe('presence status values', () => {
  // The selection is hr/models/hr_employee.py:129-132, extended by hr_presence.
  test('each state has its display label', () => {
    expect(presenceStateLabel('present')).toBe('Present');
    expect(presenceStateLabel('absent')).toBe('Absent');
    expect(presenceStateLabel('out_of_working_hour')).toBe('Off-Hours');
    expect(HR_PRESENCE_STATE_LABELS).toEqual({
      present: 'Present',
      absent: 'Absent',
      out_of_working_hour: 'Off-Hours',
    });
  });

  test('the public employee copies the employee state', () => {
    // hr/models/hr_employee_public.py:165-166 delegates with
    // _compute_from_employee('hr_presence_state').
    for (const state of ['present', 'absent', 'out_of_working_hour'] as const) {
      expect(computePublicPresenceState(state)).toBe(state);
    }
  });
});
