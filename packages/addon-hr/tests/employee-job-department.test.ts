import { describe, expect, test } from 'bun:test';

import {
  computeIsCustomJobTitle,
  computeJobTitle,
  computeMemberOfDepartment,
  inverseJobTitle,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_version.py:230-244 and
// :705-729. Odoo cases: odoo-old/addons/hr/tests/test_hr_employee.py
// (test_job_title, test_employee_member_of_department).

describe('computeJobTitle (_compute_job_title, hr_version.py:230-234)', () => {
  test('the job title follows the test_job_title sequence', () => {
    // Assigning the first job writes its name.
    const first = { jobId: 1n, originJobId: 1n, jobName: 'first job' };
    expect(computeJobTitle({ ...first, isCustomJobTitle: false, jobTitle: null })).toBe(
      'first job',
    );
    // A custom title is kept while the job does not change.
    expect(
      computeJobTitle({ ...first, isCustomJobTitle: true, jobTitle: 'custom job title' }),
    ).toBe('custom job title');
    // Renaming the job does not rewrite the custom title.
    expect(
      computeJobTitle({
        ...first,
        jobName: 'first job modified',
        isCustomJobTitle: true,
        jobTitle: 'custom job title',
      }),
    ).toBe('custom job title');
    // A new job replaces the title.
    expect(
      computeJobTitle({
        jobId: 2n,
        originJobId: 1n,
        jobName: 'second job',
        isCustomJobTitle: false,
        jobTitle: 'custom job title',
      }),
    ).toBe('second job');
    // Switching back to the first job gives its name again.
    expect(
      computeJobTitle({
        jobId: 1n,
        originJobId: 2n,
        jobName: 'first job modified',
        isCustomJobTitle: false,
        jobTitle: 'second job',
      }),
    ).toBe('first job modified');
  });

  test('a version without a job is not computed', () => {
    expect(
      computeJobTitle({
        jobId: null,
        originJobId: null,
        jobName: null,
        isCustomJobTitle: false,
        jobTitle: 'kept',
      }),
    ).toBe('kept');
  });
});

describe('inverseJobTitle (_inverse_job_title, hr_version.py:235-238)', () => {
  test('a title different from the job name is custom', () => {
    expect(inverseJobTitle({ jobId: 1n, jobName: 'first job', jobTitle: 'custom' })).toBe(true);
    expect(inverseJobTitle({ jobId: 1n, jobName: 'first job', jobTitle: 'first job' })).toBe(false);
  });

  test('without a job both empty values compare equal', () => {
    expect(inverseJobTitle({ jobId: null, jobName: null, jobTitle: null })).toBe(false);
    expect(inverseJobTitle({ jobId: null, jobName: null, jobTitle: 'custom' })).toBe(true);
  });
});

describe('computeIsCustomJobTitle (_compute_is_custom_job_title, hr_version.py:240-244)', () => {
  test('a changed job resets the flag', () => {
    expect(computeIsCustomJobTitle({ jobId: 2n, originJobId: 1n })).toBe(false);
  });

  test('an unchanged job or no job assigns nothing', () => {
    expect(computeIsCustomJobTitle({ jobId: 1n, originJobId: 1n })).toBeNull();
    expect(computeIsCustomJobTitle({ jobId: null, originJobId: null })).toBeNull();
  });
});

describe('computeMemberOfDepartment (_compute_part_of_department, hr_version.py:705-729)', () => {
  // test_employee_member_of_department: dept main > sub > sub-sub; parent is
  // above main; other is unrelated.
  const main = 1n;
  const sub = 2n;
  const subSub = 3n;
  const other = 4n;
  const parent = 5n;
  const childIdsByDepartmentId = new Map<bigint, readonly bigint[]>([
    [main, [sub]],
    [sub, [subSub]],
    [parent, [main]],
  ]);
  const activeDepartmentId = main;

  test('the active department and all its descendants are members', () => {
    const member = (departmentId: bigint | null): boolean =>
      computeMemberOfDepartment({
        departmentId,
        activeDepartmentId,
        childIdsByDepartmentId,
      });
    expect(member(main)).toBe(true);
    expect(member(sub)).toBe(true);
    expect(member(subSub)).toBe(true);
    expect(member(other)).toBe(false);
    expect(member(parent)).toBe(false);
    expect(member(null)).toBe(false);
  });

  test('without an active department nobody is a member', () => {
    expect(
      computeMemberOfDepartment({
        departmentId: main,
        activeDepartmentId: null,
        childIdsByDepartmentId,
      }),
    ).toBe(false);
  });

  test('a department cycle terminates', () => {
    expect(
      computeMemberOfDepartment({
        departmentId: 2n,
        activeDepartmentId: 1n,
        childIdsByDepartmentId: new Map([
          [1n, [2n]],
          [2n, [1n]],
        ]),
      }),
    ).toBe(true);
  });
});
