import { describe, expect, test } from 'bun:test';
import {
  SKILL_SEQUENCE_DEFAULT,
  compareSkillOrder,
  computeSkillColor,
  computeSkillDisplayName,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_skill.py
//   _order :10, sequence default :13, color related :15,
//   _compute_display_name :17-23.
// The base display name is odoo/orm/models.py:1503-1519 with
// Char.convert_to_display_name (odoo/orm/fields.py:1220-1222).

describe('compareSkillOrder (_order = "sequence, name", :10)', () => {
  // data/hr_skill_data.xml lists the language skills French 1, Spanish 2,
  // English 3, German 4: the intended order. No Odoo test asserts it.
  test('the language skills sort by sequence', () => {
    const skills = [
      { sequence: 3, name: 'English' },
      { sequence: 1, name: 'French' },
      { sequence: 4, name: 'German' },
      { sequence: 2, name: 'Spanish' },
    ];
    expect(skills.sort(compareSkillOrder).map((skill) => skill.name)).toEqual([
      'French',
      'Spanish',
      'English',
      'German',
    ]);
  });

  test('a NULL sequence sorts last like PostgreSQL ASC', () => {
    const skills = [
      { sequence: null, name: 'No sequence' },
      { sequence: 10, name: 'Communication' },
    ];
    expect(skills.sort(compareSkillOrder).map((skill) => skill.sequence)).toEqual([10, null]);
  });

  test('equal sequences sort by name', () => {
    const skills = [
      { sequence: 10, name: 'Teamwork' },
      { sequence: 10, name: 'Adaptability' },
    ];
    expect(skills.sort(compareSkillOrder).map((skill) => skill.name)).toEqual([
      'Adaptability',
      'Teamwork',
    ]);
  });
});

describe('computeSkillDisplayName (_compute_display_name, :17-23)', () => {
  test('the skill dropdown shows the type between parentheses', () => {
    expect(
      computeSkillDisplayName({
        fromSkillDropdown: true,
        name: 'French',
        skillTypeName: 'Languages',
      }),
    ).toBe('French (Languages)');
  });

  test('outside the dropdown the base display name is the skill name', () => {
    expect(computeSkillDisplayName({ fromSkillDropdown: false, name: 'French' })).toBe('French');
  });

  test('an empty name has no base display name, like Char.convert_to_display_name', () => {
    expect(computeSkillDisplayName({ fromSkillDropdown: false, name: '' })).toBe(false);
  });
});

describe('computeSkillColor (color related skill_type_id.color, :15)', () => {
  test('the skill follows its type color', () => {
    expect(computeSkillColor(4)).toBe(4);
    expect(computeSkillColor(null)).toBeNull();
  });
});

describe('skill defaults', () => {
  test('sequence defaults to 10 (:13)', () => {
    expect(SKILL_SEQUENCE_DEFAULT).toBe(10);
  });
});
