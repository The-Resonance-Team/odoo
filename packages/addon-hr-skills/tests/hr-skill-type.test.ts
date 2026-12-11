import { describe, expect, test } from 'bun:test';
import {
  SKILL_TYPE_ACTIVE_DEFAULT,
  SKILL_TYPE_COLOR_MAX,
  SKILL_TYPE_COLOR_MIN,
  checkSkillTypeContent,
  compareSkillTypeOrder,
  computeLevelsCount,
  computeSkillTypeDefaultColor,
  computeSkillTypeDisplayName,
  planSkillTypeCopy,
  planSkillTypeLevelOnchange,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_skill_type.py
//   _order :12, _get_default_color :14-15, defaults :17-24,
//   _check_no_null_skill_or_skill_level :26-35, _compute_display_name :37-42,
//   _compute_levels_count :44-52, _onchange_skill_level_ids :54-61,
//   copy_data :63-72.

const MEDAL = '\u{1F396}';

describe('compareSkillTypeOrder (_order = "sequence, name", :12)', () => {
  // No Odoo test asserts the skill type order; the data files list the
  // intended order (data/hr_skill_data.xml: Languages 1, Soft Skills 2;
  // data/hr_skill_demo.xml: Programming 3, IT 4, Marketing 5, Certifications 6).
  test('the default types sort by sequence', () => {
    const types = [
      { sequence: 2, name: 'Soft Skills' },
      { sequence: 1, name: 'Languages' },
    ];
    expect(types.sort(compareSkillTypeOrder).map((type) => type.name)).toEqual([
      'Languages',
      'Soft Skills',
    ]);
  });

  test('a NULL sequence sorts last like PostgreSQL ASC', () => {
    const types = [
      { sequence: null, name: 'No sequence' },
      { sequence: 5, name: 'Marketing' },
      { sequence: 3, name: 'Programming Languages' },
    ];
    expect(types.sort(compareSkillTypeOrder).map((type) => type.sequence)).toEqual([3, 5, null]);
  });

  test('equal sequences sort by name', () => {
    const types = [
      { sequence: 10, name: 'Zeta' },
      { sequence: 10, name: 'Alpha' },
    ];
    expect(types.sort(compareSkillTypeOrder).map((type) => type.name)).toEqual(['Alpha', 'Zeta']);
  });
});

describe('computeSkillTypeDefaultColor (_get_default_color, :14-15)', () => {
  test('the draw maps onto randint(1, 11), both bounds included', () => {
    expect(computeSkillTypeDefaultColor(0)).toBe(1);
    expect(computeSkillTypeDefaultColor(0.5)).toBe(6);
    expect(computeSkillTypeDefaultColor(10 / 11)).toBe(11);
    expect(computeSkillTypeDefaultColor(0.999999)).toBe(11);
  });

  test('the randint range counts 11 colors', () => {
    expect(SKILL_TYPE_COLOR_MAX - SKILL_TYPE_COLOR_MIN + 1).toBe(11);
  });
});

describe('computeSkillTypeDisplayName (_compute_display_name, :37-42)', () => {
  test('a certification type appends the military medal', () => {
    expect(computeSkillTypeDisplayName({ name: 'Certifications', isCertification: true })).toBe(
      `Certifications${MEDAL}`,
    );
  });

  test('a regular type shows its name', () => {
    expect(computeSkillTypeDisplayName({ name: 'Languages', isCertification: false })).toBe(
      'Languages',
    );
  });
});

describe('computeLevelsCount (_compute_levels_count, :44-52)', () => {
  test('the read-group count is used per type', () => {
    const counts = new Map<bigint, number>([
      [1n, 4],
      [2n, 6],
    ]);
    expect(computeLevelsCount(1n, counts)).toBe(4);
    expect(computeLevelsCount(2n, counts)).toBe(6);
  });

  test('a type without a row counts 0', () => {
    expect(computeLevelsCount(3n, new Map())).toBe(0);
  });
});

describe('checkSkillTypeContent (_check_no_null_skill_or_skill_level, :26-35)', () => {
  test('a type with skills and levels is accepted', () => {
    expect(checkSkillTypeContent([{ name: 'Languages', skillCount: 3, levelCount: 6 }])).toBeNull();
  });

  test('a type without skills is rejected', () => {
    expect(checkSkillTypeContent([{ name: 'Languages', skillCount: 0, levelCount: 6 }])).toBe(
      'The following skills type must contain at least one skill and one level: Languages',
    );
  });

  test('a type without levels is rejected', () => {
    expect(checkSkillTypeContent([{ name: 'Soft Skills', skillCount: 5, levelCount: 0 }])).toBe(
      'The following skills type must contain at least one skill and one level: Soft Skills',
    );
  });

  test('every incorrect type is listed on its own line', () => {
    expect(
      checkSkillTypeContent([
        { name: 'Languages', skillCount: 0, levelCount: 6 },
        { name: 'Soft Skills', skillCount: 5, levelCount: 0 },
        { name: 'IT', skillCount: 1, levelCount: 1 },
      ]),
    ).toBe(
      'The following skills type must contain at least one skill and one level: Languages\nSoft Skills',
    );
  });
});

describe('planSkillTypeLevelOnchange (_onchange_skill_level_ids, :54-61)', () => {
  test('the new default clears every other level', () => {
    expect(
      planSkillTypeLevelOnchange([
        { id: 1n, technicalIsNewDefault: false },
        { id: 2n, technicalIsNewDefault: true },
        { id: 3n, technicalIsNewDefault: false },
      ]),
    ).toEqual({ newDefaultLevelId: 2n, clearedLevelIds: [1n, 3n] });
  });

  test('no flagged level means no plan', () => {
    expect(planSkillTypeLevelOnchange([{ id: 1n, technicalIsNewDefault: false }])).toBeNull();
    expect(planSkillTypeLevelOnchange([])).toBeNull();
  });

  test('the first flagged level wins and the loop stops', () => {
    expect(
      planSkillTypeLevelOnchange([
        { id: 1n, technicalIsNewDefault: true },
        { id: 2n, technicalIsNewDefault: true },
      ]),
    ).toEqual({ newDefaultLevelId: 1n, clearedLevelIds: [2n] });
  });
});

describe('planSkillTypeCopy (copy_data, :63-72)', () => {
  test('the copy resets the color and recreates skills by name', () => {
    const plan = planSkillTypeCopy({ name: 'Languages', color: 7 }, ['French', 'English']);
    expect(plan.values).toEqual({ name: 'Languages', color: 0 });
    expect(plan.skillIds).toEqual([
      { operation: 'create', values: { name: 'French' } },
      { operation: 'create', values: { name: 'English' } },
    ]);
  });

  test('a type without skills copies no skill command', () => {
    expect(planSkillTypeCopy({ name: 'Empty' }, []).skillIds).toEqual([]);
  });
});

describe('skill type defaults', () => {
  test('active defaults to true (:17)', () => {
    expect(SKILL_TYPE_ACTIVE_DEFAULT).toBe(true);
  });
});
