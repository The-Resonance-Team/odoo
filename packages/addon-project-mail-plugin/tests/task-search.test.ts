import { describe, expect, test } from 'bun:test';

import {
  buildTaskNameSearchDomain,
  buildTaskSearchResult,
  compareTasksByStateDesc,
  formatTask,
  type SearchableTask,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _search_records :27-35 (the task domain), _search_and_format_tasks :85-99.

function task(overrides: Partial<SearchableTask> = {}): SearchableTask {
  return {
    id: 1n,
    name: 'Task',
    projectId: 10n,
    projectName: 'Project',
    partnerId: null,
    state: '01_in_progress',
    ...overrides,
  };
}

describe('buildTaskNameSearchDomain (:32)', () => {
  test('one term is one name ilike leaf', () => {
    expect(buildTaskNameSearchDomain(['task'])).toEqual([['name', 'ilike', 'task']]);
  });

  test('terms OR together', () => {
    expect(buildTaskNameSearchDomain(['a', 'b'])).toEqual([
      '|',
      ['name', 'ilike', 'a'],
      ['name', 'ilike', 'b'],
    ]);
  });

  test('no term is the FALSE domain, like Domain.OR([])', () => {
    expect(buildTaskNameSearchDomain([])).toEqual([[0, '=', 1]]);
  });
});

describe('compareTasksByStateDesc (:90-91)', () => {
  test('states sort descending as strings', () => {
    const states = [
      '01_in_progress',
      '1_done',
      '02_changes_requested',
      '04_waiting_normal',
      '1_canceled',
    ];
    expect([...states].sort((a, b) => compareTasksByStateDesc({ state: a }, { state: b }))).toEqual(
      ['1_done', '1_canceled', '04_waiting_normal', '02_changes_requested', '01_in_progress'],
    );
  });

  test('equal states compare equal', () => {
    expect(compareTasksByStateDesc({ state: '1_done' }, { state: '1_done' })).toBe(0);
  });
});

describe('formatTask (:181-187)', () => {
  test('the four fields use Odoo key names', () => {
    expect(formatTask({ id: 1n, name: 'T', projectName: 'P', partnerId: 3n })).toEqual({
      id: 1n,
      name: 'T',
      project_name: 'P',
      partner_id: 3n,
    });
  });
});

describe('buildTaskSearchResult (:85-99)', () => {
  test('the count is every match while the values keep read access only', () => {
    const result = buildTaskSearchResult(
      [
        task({ id: 1n, projectId: 10n }),
        task({ id: 2n, projectId: 20n }),
        task({ id: 3n, projectId: null }),
      ],
      [10n],
    );
    expect(result.count).toBe(3);
    expect(result.values).toEqual([
      { id: 1n, name: 'Task', project_name: 'Project', partner_id: null },
    ]);
  });

  test('the limit applies before the project access filter', () => {
    const result = buildTaskSearchResult(
      [
        task({ id: 1n, projectId: 10n, state: '1_done' }),
        task({ id: 2n, projectId: 20n, state: '01_in_progress' }),
      ],
      [20n],
      1,
    );
    expect(result.count).toBe(2);
    expect(result.values).toEqual([]);
  });

  test('the state order fills the limit first', () => {
    const result = buildTaskSearchResult(
      [
        task({ id: 1n, state: '01_in_progress' }),
        task({ id: 2n, state: '1_done' }),
        task({ id: 3n, state: '04_waiting_normal' }),
      ],
      [10n],
      2,
    );
    expect(result.values.map((value) => value.id)).toEqual([2n, 3n]);
  });
});
