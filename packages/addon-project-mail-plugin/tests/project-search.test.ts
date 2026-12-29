import { describe, expect, test } from 'bun:test';

import {
  buildProjectSearchDomain,
  buildProjectSearchResult,
  compareProjectsForSearch,
  formatProjectSearchRecord,
  orderProjectsForSearch,
  type ProjectSearchCandidate,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _search_and_format_projects :37-83.

function project(overrides: Partial<ProjectSearchCandidate> = {}): ProjectSearchCandidate {
  return {
    id: 1n,
    name: 'Project',
    partnerName: null,
    companyName: 'Company',
    stageName: null,
    companyId: 1n,
    isFavorite: false,
    isCurrentUser: false,
    ...overrides,
  };
}

describe('buildProjectSearchDomain (:41-48)', () => {
  test('no query only hides templates', () => {
    expect(buildProjectSearchDomain([], { groupProjectStages: false })).toEqual([
      ['is_template', '=', false],
    ]);
  });

  test('queries OR the name ilike leaves', () => {
    expect(buildProjectSearchDomain(['a', 'b'], { groupProjectStages: false })).toEqual([
      '&',
      '|',
      ['name', 'ilike', 'a'],
      ['name', 'ilike', 'b'],
      ['is_template', '=', false],
    ]);
  });

  test('a stage manager also excludes folded stages', () => {
    expect(buildProjectSearchDomain([], { groupProjectStages: true })).toEqual([
      '&',
      ['is_template', '=', false],
      '|',
      ['stage_id', '=', false],
      ['stage_id.fold', '=', false],
    ]);
  });

  test('one query nests the name OR, the template leaf and the stage OR', () => {
    expect(buildProjectSearchDomain(['a'], { groupProjectStages: true })).toEqual([
      '&',
      '&',
      ['name', 'ilike', 'a'],
      ['is_template', '=', false],
      '|',
      ['stage_id', '=', false],
      ['stage_id.fold', '=', false],
    ]);
  });

  test('an empty string query is still a query', () => {
    expect(buildProjectSearchDomain([''], { groupProjectStages: false })).toEqual([
      '&',
      ['name', 'ilike', ''],
      ['is_template', '=', false],
    ]);
  });
});

describe('orderProjectsForSearch (:50-70)', () => {
  const favorite = project({ id: 1n, isFavorite: true });
  const responsible = project({ id: 2n, isCurrentUser: true });
  const plain = project({ id: 3n });

  test('favorites first, then responsible, then the rest', () => {
    expect(orderProjectsForSearch([plain, responsible, favorite]).map((p) => p.id)).toEqual([
      1n,
      2n,
      3n,
    ]);
  });

  test('the limit applies after the order', () => {
    expect(orderProjectsForSearch([plain, responsible, favorite], 2).map((p) => p.id)).toEqual([
      1n,
      2n,
    ]);
  });

  test('ties keep the input order', () => {
    const first = project({ id: 10n });
    const second = project({ id: 11n });
    expect(orderProjectsForSearch([second, first]).map((p) => p.id)).toEqual([11n, 10n]);
  });

  test('the comparator orders favorite, then responsible', () => {
    expect(compareProjectsForSearch(favorite, plain)).toBeLessThan(0);
    expect(compareProjectsForSearch(plain, responsible)).toBeGreaterThan(0);
    expect(compareProjectsForSearch(plain, project({ id: 9n }))).toBe(0);
  });
});

describe('formatProjectSearchRecord (:73-83)', () => {
  test('the field list uses Odoo key names', () => {
    expect(
      formatProjectSearchRecord(
        project({
          id: 5n,
          name: 'P',
          partnerName: 'Partner',
          companyName: 'Co',
          stageName: 'Stage',
          companyId: 9n,
        }),
        true,
      ),
    ).toEqual({
      id: 5n,
      name: 'P',
      partner_name: 'Partner',
      company_name: 'Co',
      stage_name: 'Stage',
      company_id: 9n,
    });
  });

  test('stage_name is null without the stage group', () => {
    expect(formatProjectSearchRecord(project({ stageName: 'Stage' }), false).stage_name).toBeNull();
  });

  test('stage_name is null when a stage manager project has no stage', () => {
    expect(formatProjectSearchRecord(project({ stageName: null }), true).stage_name).toBeNull();
  });
});

describe('buildProjectSearchResult (:73-83)', () => {
  test('the count covers every match while the limit shapes the values', () => {
    const result = buildProjectSearchResult([project({ id: 1n }), project({ id: 2n })], {
      groupProjectStages: false,
      limit: 1,
    });
    expect(result.count).toBe(2);
    expect(result.values.map((value) => value.id)).toEqual([1n]);
  });

  test('Odoo test_user_lang: one match, count 1, the translated name passes through', () => {
    // odoo-old/addons/project_mail_plugin/tests/test_controller.py:12-53.
    // The user language translation is the caller's context; the formatter
    // returns project.name unchanged.
    const translated = project({ id: 7n, name: '[FR] Test Mail Plugin' });
    const result = buildProjectSearchResult([translated], { groupProjectStages: false });
    expect(result.count).toBe(1);
    expect(result.values).toEqual([
      {
        id: 7n,
        name: '[FR] Test Mail Plugin',
        partner_name: null,
        company_name: 'Company',
        stage_name: null,
        company_id: 1n,
      },
    ]);
  });
});
