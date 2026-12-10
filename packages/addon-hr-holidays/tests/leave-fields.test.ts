import { describe, expect, test } from 'bun:test';

import {
  computeCompanyId,
  computeDepartmentId,
  computeLastSeveralDays,
  computeTz,
  computeTzMismatch,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_last_several_days :1149-1154, _compute_tz_mismatch :1156-1160,
//   _compute_tz :1162-1168, _compute_company_id :1144-1147,
//   _compute_department_id :853-856.

describe('computeLastSeveralDays (_compute_last_several_days, :1149-1154)', () => {
  test('a request on one day is not several days', () => {
    expect(
      computeLastSeveralDays({ requestDateFrom: '2030-09-02', requestDateTo: '2030-09-02' }),
    ).toBe(false);
  });

  test('an end after the start is several days', () => {
    // :1153: request_date_to > request_date_from.
    expect(
      computeLastSeveralDays({ requestDateFrom: '2030-09-02', requestDateTo: '2030-09-03' }),
    ).toBe(true);
  });

  test('an end before the start is a half-edited request, not several days', () => {
    expect(
      computeLastSeveralDays({ requestDateFrom: '2030-09-03', requestDateTo: '2030-09-02' }),
    ).toBe(false);
  });

  test('missing request dates are not several days', () => {
    expect(computeLastSeveralDays({ requestDateFrom: null, requestDateTo: '2030-09-03' })).toBe(
      false,
    );
    expect(computeLastSeveralDays({ requestDateFrom: '2030-09-02', requestDateTo: null })).toBe(
      false,
    );
  });
});

describe('computeTz (_compute_tz, :1162-1168)', () => {
  test('the employee timezone wins', () => {
    // :1165-1166: employee._get_tz(date_from) or the user fallback.
    expect(computeTz({ userTz: 'Europe/Brussels', employeeTz: 'Asia/Tokyo' })).toBe('Asia/Tokyo');
  });

  test('without an employee timezone the user timezone is used', () => {
    expect(computeTz({ userTz: 'Europe/Brussels', employeeTz: null })).toBe('Europe/Brussels');
  });

  test('without any timezone the fallback is UTC', () => {
    // :1164: self.env.user.tz or 'UTC'.
    expect(computeTz({ userTz: null, employeeTz: null })).toBe('UTC');
  });
});

describe('computeTzMismatch (_compute_tz_mismatch, :1156-1160)', () => {
  test('a different request timezone is a mismatch', () => {
    expect(computeTzMismatch({ tz: 'Asia/Tokyo', userTz: 'Europe/Brussels' })).toBe(true);
  });

  test('the same timezone is not a mismatch', () => {
    expect(computeTzMismatch({ tz: 'Europe/Brussels', userTz: 'Europe/Brussels' })).toBe(false);
  });

  test('a request in UTC against a user without timezone is a mismatch', () => {
    // :1159 compares the field values: 'UTC' != False in Odoo; only False == False matches.
    expect(computeTzMismatch({ tz: 'UTC', userTz: null })).toBe(true);
    expect(computeTzMismatch({ tz: null, userTz: null })).toBe(false);
  });
});

describe('computeCompanyId (_compute_company_id, :1144-1147)', () => {
  test('the employee company wins', () => {
    expect(
      computeCompanyId({
        employeeCompanyId: 3n,
        departmentCompanyId: 2n,
        environmentCompanyId: 1n,
      }),
    ).toBe(3n);
  });

  test('the department company is second', () => {
    expect(
      computeCompanyId({
        employeeCompanyId: null,
        departmentCompanyId: 2n,
        environmentCompanyId: 1n,
      }),
    ).toBe(2n);
  });

  test('the environment company is the fallback', () => {
    expect(
      computeCompanyId({
        employeeCompanyId: null,
        departmentCompanyId: null,
        environmentCompanyId: 1n,
      }),
    ).toBe(1n);
  });
});

describe('computeDepartmentId (_compute_department_id, :853-856)', () => {
  // Odoo case: addons/hr_holidays/tests/test_change_department.py:34-37 (the request
  // department follows the employee department).
  test('the department is the employee department', () => {
    // :856: holiday.department_id = holiday.employee_id.department_id.
    expect(computeDepartmentId(7n)).toBe(7n);
  });

  test('an employee without department gives no department', () => {
    expect(computeDepartmentId(null)).toBeNull();
  });
});
