import { describe, expect, test } from 'bun:test';

import {
  TASK_USER_SKILL_SEARCH_FIELD,
  TASK_USER_SKILL_SEARCH_LABEL,
  searchTaskUserSkillDomain,
} from '../index';

// project_hr_skills/views/project_task_views.xml:9:
// filter_domain="['|', ('user_ids', '=', False), ('user_skill_ids', 'ilike', self)]"

describe('searchTaskUserSkillDomain', () => {
  test('unions the unassigned branch with the skill match', () => {
    expect(searchTaskUserSkillDomain('python')).toEqual([
      '|',
      ['user_ids', '=', false],
      ['user_skill_ids', 'ilike', 'python'],
    ]);
  });

  test('the skill branch matches the search field case-insensitively', () => {
    const domain = searchTaskUserSkillDomain('SQL');
    expect(domain[0]).toBe('|');
    expect(domain[1]).toEqual(['user_ids', '=', false]);
    expect(domain[2]).toEqual(['user_skill_ids', 'ilike', 'SQL']);
  });

  test('the value is passed through unchanged, including empty text', () => {
    expect(searchTaskUserSkillDomain('')[2]).toEqual(['user_skill_ids', 'ilike', '']);
  });

  test('each call returns a fresh domain', () => {
    const first = searchTaskUserSkillDomain('a');
    const second = searchTaskUserSkillDomain('a');
    expect(first).toEqual(second);
    expect(first).not.toBe(second);
    expect(first[1]).not.toBe(second[1]);
  });

  test('the search field and label are the view ones', () => {
    expect(TASK_USER_SKILL_SEARCH_FIELD).toBe('user_skill_ids');
    expect(TASK_USER_SKILL_SEARCH_LABEL).toBe('Skills');
  });
});
