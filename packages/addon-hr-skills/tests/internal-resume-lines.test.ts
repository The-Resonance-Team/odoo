import { describe, expect, test } from 'bun:test';

import type { ResumeVersionRef } from '../index';
import { checkResumeAccess, getInternalResumeLines, RESUME_ACCESS_MESSAGE } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_employee.py:156-212
// (get_internal_resume_lines). Versions arrive in hr.version order
// (_order = "date_version"). No Odoo unit test covers the method; the cases
// derive from the source.

function version(values: Partial<ResumeVersionRef> & { id: bigint }): ResumeVersionRef {
  return {
    dateVersion: '2020-01-01',
    contractDateStart: null,
    contractDateEnd: null,
    jobTitle: null,
    ...values,
  };
}

describe('checkResumeAccess (:162-163)', () => {
  test('a readable public employee passes', () => {
    expect(checkResumeAccess(true)).toBeNull();
  });

  test('an unreadable employee returns the AccessError message', () => {
    expect(checkResumeAccess(false)).toBe(RESUME_ACCESS_MESSAGE);
    expect(RESUME_ACCESS_MESSAGE).toBe('You cannot access the resume of this employee.');
  });
});

describe('getInternalResumeLines (:156-212)', () => {
  test('no versions give no lines (:165-167)', () => {
    expect(getInternalResumeLines([])).toEqual([]);
  });

  test('one titled version starts at date_version and ends at the contract end (:195-203)', () => {
    expect(
      getInternalResumeLines([
        version({
          id: 1n,
          dateVersion: '2020-01-01',
          contractDateStart: '2020-02-01',
          contractDateEnd: '2020-12-31',
          jobTitle: 'Dev',
        }),
      ]),
    ).toEqual([{ id: 1n, jobTitle: 'Dev', dateStart: '2020-02-01', dateEnd: '2020-12-31' }]);
  });

  test('an open contract leaves the last line open-ended (:202)', () => {
    expect(getInternalResumeLines([version({ id: 1n, jobTitle: 'Dev' })])).toEqual([
      { id: 1n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: null },
    ]);
  });

  test('continuous versions with one title merge into the last version line (:184-193)', () => {
    expect(
      getInternalResumeLines([
        version({ id: 1n, dateVersion: '2020-01-01', jobTitle: 'Dev' }),
        version({ id: 2n, dateVersion: '2020-06-01', jobTitle: 'Dev' }),
      ]),
    ).toEqual([{ id: 2n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: null }]);
  });

  test('a contract start later than date_version opens the merged interval (:172)', () => {
    expect(
      getInternalResumeLines([
        version({
          id: 1n,
          dateVersion: '2020-01-01',
          contractDateStart: '2020-02-01',
          jobTitle: 'Dev',
        }),
        version({ id: 2n, dateVersion: '2020-06-01', jobTitle: 'Dev' }),
      ]),
    ).toEqual([{ id: 2n, jobTitle: 'Dev', dateStart: '2020-02-01', dateEnd: null }]);
  });

  test('a title change splits the lines and returns them latest first (:184-190, :212)', () => {
    expect(
      getInternalResumeLines([
        version({ id: 1n, dateVersion: '2020-01-01', jobTitle: 'Dev' }),
        version({ id: 2n, dateVersion: '2020-06-01', jobTitle: 'Lead' }),
      ]),
    ).toEqual([
      { id: 2n, jobTitle: 'Lead', dateStart: '2020-06-01', dateEnd: null },
      { id: 1n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: '2020-05-31' },
    ]);
  });

  test('a contract end before the next version is a gap (:173, :184)', () => {
    expect(
      getInternalResumeLines([
        version({
          id: 1n,
          dateVersion: '2020-01-01',
          contractDateEnd: '2020-03-31',
          jobTitle: 'Dev',
        }),
        version({ id: 2n, dateVersion: '2020-06-01', jobTitle: 'Dev' }),
      ]),
    ).toEqual([
      { id: 2n, jobTitle: 'Dev', dateStart: '2020-06-01', dateEnd: null },
      { id: 1n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: '2020-03-31' },
    ]);
  });

  test('a version without a title produces no line', () => {
    expect(
      getInternalResumeLines([
        version({ id: 1n, dateVersion: '2020-01-01', jobTitle: 'Dev' }),
        version({ id: 2n, dateVersion: '2020-06-01' }),
      ]),
    ).toEqual([{ id: 1n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: '2020-05-31' }]);
  });

  test('a titled version after a title-less one starts its own line', () => {
    expect(
      getInternalResumeLines([
        version({ id: 1n, dateVersion: '2020-01-01', jobTitle: 'Dev' }),
        version({ id: 2n, dateVersion: '2020-06-01' }),
        version({ id: 3n, dateVersion: '2020-09-01', jobTitle: 'Lead' }),
      ]),
    ).toEqual([
      { id: 3n, jobTitle: 'Lead', dateStart: '2020-09-01', dateEnd: null },
      { id: 1n, jobTitle: 'Dev', dateStart: '2020-01-01', dateEnd: '2020-05-31' },
    ]);
  });
});
