import { describe, expect, test } from 'bun:test';
import {
  JOB_SKILL_TYPE_DOMAIN,
  UnsupportedJobSkillSearchOperator,
  computeCurrentJobSkillIds,
  computeSkillIds,
  currentJobSkillFilterDomain,
  mergeJobSkillCommands,
  searchCurrentJobSkillDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_job.py
//   job_skill_ids :8-13, current_job_skill_ids :14-19, skill_ids :20-24,
//   _compute_current_job_skill_ids :26-32, _search_current_job_skill_ids :34-49,
//   _compute_skill_ids :51-54, create :56-61, write :63-67.
// No Odoo test asserts these computes; expected values are transcribed from
// the source (see docs/diff/hr-skills-master.md).

describe('computeCurrentJobSkillIds (_compute_current_job_skill_ids, :26-32)', () => {
  const today = '2026-12-11';

  test('an open-ended skill is current', () => {
    expect(computeCurrentJobSkillIds([{ id: 1n, validTo: null }], today)).toEqual([1n]);
  });

  test('a skill stopping today or later is current', () => {
    expect(
      computeCurrentJobSkillIds(
        [
          { id: 1n, validTo: '2026-12-11' },
          { id: 2n, validTo: '2027-01-01' },
        ],
        today,
      ),
    ).toEqual([1n, 2n]);
  });

  test('an expired skill is not current', () => {
    expect(computeCurrentJobSkillIds([{ id: 1n, validTo: '2026-12-10' }], today)).toEqual([]);
  });
});

describe('searchCurrentJobSkillDomain (_search_current_job_skill_ids, :34-49)', () => {
  test('in adds the id condition to the validity test', () => {
    expect(searchCurrentJobSkillDomain('in', [1n, 2n])).toEqual([
      '&',
      '|',
      ['valid_to', '=', false],
      ['valid_to', '>=', 'today'],
      ['id', 'in', [1n, 2n]],
    ]);
  });

  test('not in uses the same id condition as in (source :45-46)', () => {
    expect(searchCurrentJobSkillDomain('not in', [1n])).toEqual([
      '&',
      '|',
      ['valid_to', '=', false],
      ['valid_to', '>=', 'today'],
      ['id', 'in', [1n]],
    ]);
  });

  test('any with a domain ANDs that domain', () => {
    expect(searchCurrentJobSkillDomain('any', [['skill_id', '=', 3n]])).toEqual([
      '&',
      '|',
      ['valid_to', '=', false],
      ['valid_to', '>=', 'today'],
      ['skill_id', '=', 3n],
    ]);
  });

  test('any with an empty value only keeps the validity test', () => {
    expect(searchCurrentJobSkillDomain('any', [])).toEqual([
      '|',
      ['valid_to', '=', false],
      ['valid_to', '>=', 'today'],
    ]);
  });

  test('an unsupported operator raises like NotImplementedError', () => {
    expect(() => searchCurrentJobSkillDomain('=', [1n])).toThrow(UnsupportedJobSkillSearchOperator);
  });

  test('the returned filter domain searches the job skills', () => {
    expect(currentJobSkillFilterDomain([4n, 5n])).toEqual([['job_skill_ids', 'in', [4n, 5n]]]);
  });
});

describe('computeSkillIds (_compute_skill_ids, :51-54)', () => {
  test('skill ids are a recordset union in first-seen order', () => {
    expect(computeSkillIds([{ skillId: 2n }, { skillId: 1n }, { skillId: 2n }])).toEqual([2n, 1n]);
  });

  test('a job without a skill has none', () => {
    expect(computeSkillIds([])).toEqual([]);
  });
});

describe('mergeJobSkillCommands (create :56-61, write :63-67)', () => {
  test('current job skill commands are prepended', () => {
    expect(mergeJobSkillCommands(['current'], ['job'])).toEqual(['current', 'job']);
  });

  test('missing current commands keep the job skill commands', () => {
    expect(mergeJobSkillCommands([], ['job'])).toEqual(['job']);
    expect(mergeJobSkillCommands([], [])).toEqual([]);
  });
});

describe('job skill field domain (job_skill_ids, :8-13)', () => {
  test('only skills of active types are linked', () => {
    expect(JOB_SKILL_TYPE_DOMAIN).toEqual([['skill_type_id.active', '=', true]]);
  });
});
