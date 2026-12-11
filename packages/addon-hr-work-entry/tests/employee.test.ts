import { describe, expect, test } from 'bun:test';

import { planGenerateWorkEntries, toDate } from '../index';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_employee.py:13-33
//   generate_work_entries; fields.Date.to_date: odoo/orm/fields_temporal.py:158-177.

describe('toDate (fields.Date.to_date, fields_temporal.py:158-177)', () => {
  test('a date string is kept', () => {
    expect(toDate('2025-01-31')).toBe('2025-01-31');
  });

  test('a datetime string is cut to its date', () => {
    expect(toDate('2025-01-31 23:59:59')).toBe('2025-01-31');
  });

  test('a Date keeps its UTC day', () => {
    expect(toDate(new Date(Date.UTC(2025, 0, 31, 12)))).toBe('2025-01-31');
  });

  test('a falsy value is null', () => {
    expect(toDate(null)).toBeNull();
    expect(toDate(undefined)).toBeNull();
    expect(toDate('')).toBeNull();
  });
});

describe('planGenerateWorkEntries (generate_work_entries, hr_employee.py:13-33)', () => {
  test('the period is normalized to dates', () => {
    expect(planGenerateWorkEntries('2025-01-01 08:00:00', '2025-01-31 17:00:00', 2)).toEqual({
      dateStart: '2025-01-01',
      dateStop: '2025-01-31',
      selectAllEmployees: false,
    });
  });

  test('an empty recordset selects every employee', () => {
    expect(planGenerateWorkEntries('2025-01-01', '2025-01-31', 0).selectAllEmployees).toBe(true);
  });
});
