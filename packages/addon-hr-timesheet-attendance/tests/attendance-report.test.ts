import { describe, expect, test } from 'bun:test';

import { formatReadGroupOrder } from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet_attendance/report/
// hr_timesheet_attendance_report.py:73-77.
// No Odoo test covers the order defaulting; the cases derive from the source.

describe('formatReadGroupOrder (formatted_read_group, :73-77)', () => {
  test('without order the groupby specs are the order', () => {
    expect(formatReadGroupOrder(['employee_id', 'date:month'])).toBe(
      'employee_id, date:month DESC',
    );
  });

  test('only date specs are reversed', () => {
    expect(formatReadGroupOrder(['date:week', 'company_id'])).toBe('date:week DESC, company_id');
  });

  test('an explicit order is kept', () => {
    expect(formatReadGroupOrder(['date:month'], 'date:month ASC')).toBe('date:month ASC');
  });

  test('without groupby there is no order', () => {
    expect(formatReadGroupOrder([])).toBeNull();
  });
});
