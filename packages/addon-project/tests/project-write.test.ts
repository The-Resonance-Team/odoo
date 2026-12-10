import { describe, expect, test } from 'bun:test';

import { mapTasksDefaultValues, normalizeProjectDateWrites } from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py
//   write date handling :764-777, _map_tasks_default_values :531-538.

describe('normalizeProjectDateWrites (project_project.py:764-777)', () => {
  const dated = { dateStart: '2026-01-01', date: '2026-02-01' };

  test('clearing the start date clears both dates', () => {
    expect(normalizeProjectDateWrites({ date_start: null }, [dated])).toEqual({
      date_start: false,
      date: false,
    });
  });

  test('clearing the end date clears both dates', () => {
    expect(normalizeProjectDateWrites({ date: null }, [dated])).toEqual({
      date_start: false,
      date: false,
    });
  });

  test('a start date alone is dropped while a project has no end date', () => {
    expect(
      normalizeProjectDateWrites({ date_start: '2026-03-01' }, [
        { dateStart: '2026-01-01', date: null },
      ]),
    ).toEqual({});
  });

  test('a start date alone is kept once every project has an end date', () => {
    expect(normalizeProjectDateWrites({ date_start: '2026-03-01' }, [dated])).toEqual({
      date_start: '2026-03-01',
    });
  });

  test('an end date alone is dropped while a project has no start date', () => {
    expect(
      normalizeProjectDateWrites({ date: '2026-03-01' }, [{ dateStart: null, date: '2026-02-01' }]),
    ).toEqual({});
  });

  test('both dates together are always kept', () => {
    expect(
      normalizeProjectDateWrites({ date_start: '2026-03-01', date: '2026-04-01' }, [
        { dateStart: null, date: null },
      ]),
    ).toEqual({ date_start: '2026-03-01', date: '2026-04-01' });
  });

  test('unrelated values pass through and the input is not mutated', () => {
    const vals = { name: 'Pigs' };
    expect(normalizeProjectDateWrites(vals, [dated])).toEqual({ name: 'Pigs' });
    expect(vals).toEqual({ name: 'Pigs' });
  });
});

describe('mapTasksDefaultValues (project_project.py:531-538)', () => {
  test('copied tasks start in progress in the project company', () => {
    expect(mapTasksDefaultValues({ id: 4n, companyId: 2n })).toEqual({
      state: '01_in_progress',
      company_id: 2n,
      project_id: 4n,
    });
  });

  test('a project without company gives a task without company', () => {
    expect(mapTasksDefaultValues({ id: 4n, companyId: null }).company_id).toBeNull();
  });
});
