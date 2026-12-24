import { describe, expect, test } from 'bun:test';

import { selectSearchRecordsHandler, shouldSearchAllProjects } from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   search_records :18-25, _search_records :27-35.

describe('selectSearchRecordsHandler (_search_records, :27-35)', () => {
  test('project.project and project.task are handled by the addon', () => {
    expect(selectSearchRecordsHandler('project.project')).toBe('project');
    expect(selectSearchRecordsHandler('project.task')).toBe('task');
  });

  test('every other model goes to the parent', () => {
    expect(selectSearchRecordsHandler('res.partner')).toBe('super');
    expect(selectSearchRecordsHandler('')).toBe('super');
  });
});

describe('shouldSearchAllProjects (search_records, :18-25)', () => {
  test('an empty query on project.project searches all projects', () => {
    expect(shouldSearchAllProjects('project.project', null)).toBe(true);
    expect(shouldSearchAllProjects('project.project', undefined)).toBe(true);
    expect(shouldSearchAllProjects('project.project', '')).toBe(true);
    expect(shouldSearchAllProjects('project.project', [])).toBe(true);
  });

  test('a non-empty query keeps the normal search', () => {
    expect(shouldSearchAllProjects('project.project', 'abc')).toBe(false);
    expect(shouldSearchAllProjects('project.project', ['abc'])).toBe(false);
    expect(shouldSearchAllProjects('project.project', 'ab')).toBe(false);
  });

  test('another model never searches all projects', () => {
    expect(shouldSearchAllProjects('project.task', '')).toBe(false);
    expect(shouldSearchAllProjects('res.partner', null)).toBe(false);
  });
});
