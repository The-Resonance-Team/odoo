import { describe, expect, test } from 'bun:test';
import { getVersionsByEmployeeAndDate } from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_version.py
// (pinned 67611077d3ee), _get_versions_by_employee_and_date (:35-62).

describe('versions by employee and date', () => {
  const versions = [
    { id: 11, dateVersion: '2020-01-01', active: true },
    { id: 12, dateVersion: '2021-01-01', active: true },
    { id: 13, dateVersion: '2022-01-01', active: true },
  ];

  test('each date gets the version in force, the first before all of them', () => {
    const result = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[1, ['2019-06-01', '2020-06-01', '2021-06-01']]]),
      versionsByEmployee: new Map([[1, versions]]),
    });
    const byDate = result.get(1)!;
    expect(byDate.get('2019-06-01')!.id).toBe(11);
    expect(byDate.get('2020-06-01')!.id).toBe(11);
    expect(byDate.get('2021-06-01')!.id).toBe(12);
  });

  test('Odoo advances at most one version per date', () => {
    const result = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[1, ['2025-01-01']]]),
      versionsByEmployee: new Map([[1, versions]]),
    });
    expect(result.get(1)!.get('2025-01-01')!.id).toBe(12);
  });

  test('inactive versions and versions after the latest searched date are ignored', () => {
    const versionsByEmployee = new Map([
      [
        1,
        [
          { id: 14, dateVersion: '2023-06-01', active: true },
          { id: 15, dateVersion: '2022-01-01', active: false },
        ],
      ],
    ]);
    const before = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[1, ['2023-01-01']]]),
      versionsByEmployee,
    });
    expect(before.get(1)!.size).toBe(0);
    const after = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[1, ['2024-01-01']]]),
      versionsByEmployee,
    });
    expect(after.get(1)!.get('2024-01-01')!.id).toBe(14);
  });

  test('an employee without versions gets an empty map', () => {
    const result = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[2, ['2024-01-01']]]),
      versionsByEmployee: new Map(),
    });
    expect(result.get(2)!.size).toBe(0);
  });

  test('no dates means no result', () => {
    const result = getVersionsByEmployeeAndDate({
      employeeDates: new Map([[1, []]]),
      versionsByEmployee: new Map([[1, versions]]),
    });
    expect(result.size).toBe(0);
  });
});
