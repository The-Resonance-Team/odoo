import { describe, expect, test } from 'bun:test';

import {
  canEditCertificationValidityPeriod,
  checkDate,
  checkSkillLevel,
  checkSkillType,
  compareIndividualSkillOrder,
  computeCertificationSkillTypeCount,
  computeColor,
  computeDisplayName,
  computeDisplayWarningMessage,
  computeIsCertification,
  computeIsCertificationOnchange,
  computeLevelProgress,
  computeSkillTypeLevelsCount,
  computeSkillId,
  computeSkillLevelId,
  getPassiveFields,
  selectDefaultSkillTypeId,
} from '../index';

import { level, skillType } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
// (pinned 67611077d3ee). Odoo has no unit test for these computes; the
// expected values are transcribed from the source.

describe('related computes (:54-62)', () => {
  test('level progress follows the selected level, 0 without one', () => {
    expect(computeLevelProgress(level({ id: 1n, levelProgress: 70 }))).toBe(70);
    expect(computeLevelProgress(null)).toBe(0);
  });

  test('color, level count and certification follow the skill type', () => {
    const type = skillType({ id: 2n, color: 4, levelsCount: 6, isCertification: true });
    expect(computeColor(type)).toBe(4);
    expect(computeSkillTypeLevelsCount(type)).toBe(6);
    expect(computeIsCertification(type)).toBe(true);
    expect(computeColor(null)).toBe(0);
    expect(computeSkillTypeLevelsCount(null)).toBe(0);
    expect(computeIsCertification(null)).toBe(false);
  });
});

describe('default level selection (_compute_skill_level_id, :240-247)', () => {
  const levels = [
    level({ id: 1n, levelProgress: 10 }),
    level({ id: 2n, levelProgress: 50, defaultLevel: true }),
    level({ id: 3n, levelProgress: 90 }),
  ];

  test('no skill clears the level', () => {
    expect(computeSkillLevelId(null, levels)).toBeNull();
  });

  test('the default level wins over the first level', () => {
    expect(computeSkillLevelId(10n, levels)).toBe(2n);
  });

  test('the first default level wins when several are flagged', () => {
    expect(
      computeSkillLevelId(10n, [
        level({ id: 4n, defaultLevel: true }),
        level({ id: 5n, defaultLevel: true }),
      ]),
    ).toBe(4n);
  });

  test('without a default the first level is selected', () => {
    expect(computeSkillLevelId(10n, [level({ id: 6n }), level({ id: 7n })])).toBe(6n);
  });

  test('a type without levels has no level', () => {
    expect(computeSkillLevelId(10n, [])).toBeNull();
  });
});

describe('skill selection (_compute_skill_id, :232-238)', () => {
  test('the first skill of the type wins', () => {
    expect(computeSkillId(1n, [8n, 9n])).toBe(8n);
  });

  test('no skill type or no skill clears it', () => {
    expect(computeSkillId(null, [8n])).toBeNull();
    expect(computeSkillId(1n, [])).toBeNull();
  });
});

describe('display name (_compute_display_name, :249-252)', () => {
  test('skill and level names are joined', () => {
    expect(computeDisplayName('English', 'A2')).toBe('English: A2');
  });

  test('an empty many2one renders as Python False', () => {
    expect(computeDisplayName(null, null)).toBe('False: False');
  });
});

describe('validity warning (_onchange_valid_date, :254-256)', () => {
  test('warns only when the stop date is before the start date', () => {
    expect(computeDisplayWarningMessage('2024-02-01', '2024-01-31')).toBe(true);
    expect(computeDisplayWarningMessage('2024-01-01', '2024-01-01')).toBe(false);
    expect(computeDisplayWarningMessage('2024-01-01', '2024-02-01')).toBe(false);
    expect(computeDisplayWarningMessage('2024-01-01', null)).toBe(false);
    expect(computeDisplayWarningMessage(null, '2024-01-01')).toBe(false);
  });
});

describe('certification onchange (_onchange_is_certification, :226-230)', () => {
  test('the start date resets to today', () => {
    expect(
      computeIsCertificationOnchange({
        isCertification: true,
        validTo: '2024-12-31',
        today: '2024-06-01',
      }),
    ).toEqual({ validFrom: '2024-06-01', validTo: '2024-12-31' });
  });

  test('an uncertified skill loses its stop date', () => {
    expect(
      computeIsCertificationOnchange({
        isCertification: false,
        validTo: '2024-12-31',
        today: '2024-06-01',
      }),
    ).toEqual({ validFrom: '2024-06-01', validTo: null });
  });
});

describe('default skill type (_default_skill_type_id, :42-45)', () => {
  const types = [
    skillType({ id: 1n, sequence: 1 }),
    skillType({ id: 2n, sequence: 2, isCertification: true }),
    skillType({ id: 3n, sequence: 3, isCertification: true }),
  ];

  test('without the context the first type wins', () => {
    expect(selectDefaultSkillTypeId(types, false)).toBe(1n);
  });

  test('with certificate_skill the first certification wins', () => {
    expect(selectDefaultSkillTypeId(types, true)).toBe(2n);
  });

  test('no candidate gives no default', () => {
    expect(selectDefaultSkillTypeId([], false)).toBeNull();
    expect(selectDefaultSkillTypeId([types[0]], true)).toBeNull();
  });
});

describe('certification type count (_compute_certification_skill_type_count, :221-224)', () => {
  test('counts the certification types', () => {
    expect(
      computeCertificationSkillTypeCount([
        skillType({ id: 1n }),
        skillType({ id: 2n, isCertification: true }),
        skillType({ id: 3n, isCertification: true }),
      ]),
    ).toBe(2);
  });
});

describe('hooks', () => {
  test('_get_passive_fields (:20-34) adds nothing in the base mixin', () => {
    expect(getPassiveFields()).toEqual([]);
  });

  test('_can_edit_certification_validity_period (:36-40) is true', () => {
    expect(canEditCertificationValidityPeriod()).toBe(true);
  });
});

describe('order (_order, :14)', () => {
  test('null order keys sort like PostgreSQL: ASC last, DESC first', () => {
    const rows = [
      { skillTypeSequence: null, skillTypeName: 'A', skillLevelProgress: 50 },
      { skillTypeSequence: 1, skillTypeName: 'B', skillLevelProgress: null },
      { skillTypeSequence: 1, skillTypeName: 'B', skillLevelProgress: 90 },
    ];
    expect(
      [...rows]
        .sort(compareIndividualSkillOrder)
        .map((row) => row.skillTypeName + row.skillLevelProgress),
    ).toEqual(['B90', 'Bnull', 'Anull50'.replace('null', '')]);
  });

  test('skill type sequence then name, then level progress descending', () => {
    const rows = [
      { skillTypeSequence: 1, skillTypeName: 'Languages', skillLevelProgress: 10 },
      { skillTypeSequence: 1, skillTypeName: 'Languages', skillLevelProgress: 90 },
      { skillTypeSequence: 1, skillTypeName: 'Certificate', skillLevelProgress: 50 },
      { skillTypeSequence: 2, skillTypeName: 'A', skillLevelProgress: 100 },
    ];
    expect([...rows].sort(compareIndividualSkillOrder)).toEqual([
      rows[2],
      rows[1],
      rows[0],
      rows[3],
    ]);
  });
});

describe('checks', () => {
  test('_check_date (:196-205) reports each reversed range', () => {
    expect(
      checkDate([{ displayName: 'English: A2', validFrom: '2024-01-01', validTo: '2024-02-01' }]),
    ).toBeNull();
    expect(
      checkDate([
        { displayName: 'English: A2', validFrom: '2024-02-01', validTo: '2024-01-01' },
        { displayName: 'French: B1', validFrom: '2024-03-01', validTo: '2024-02-01' },
      ]),
    ).toBe(
      'The following skills have their valid stop date prior to their valid start date:\n' +
        '• English: A2 from 2024-02-01 to 2024-01-01' +
        '• French: B1 from 2024-03-01 to 2024-02-01',
    );
  });

  test('_check_skill_type (:207-212) requires the skill in the type', () => {
    expect(
      checkSkillType({
        skillId: 10n,
        skillName: 'English',
        skillTypeName: 'Languages',
        skillTypeSkillIds: [10n, 11n],
      }),
    ).toBeNull();
    expect(
      checkSkillType({
        skillId: 12n,
        skillName: 'English',
        skillTypeName: 'Languages',
        skillTypeSkillIds: [10n, 11n],
      }),
    ).toBe("The skill English and skill type Languages don't match");
  });

  test('_check_skill_level (:214-219) requires the level in the type', () => {
    expect(
      checkSkillLevel({
        skillLevelId: 100n,
        skillLevelName: 'A2',
        skillTypeName: 'Languages',
        skillTypeLevelIds: [100n, 101n],
      }),
    ).toBeNull();
    expect(
      checkSkillLevel({
        skillLevelId: 102n,
        skillLevelName: 'C1',
        skillTypeName: 'Languages',
        skillTypeLevelIds: [100n, 101n],
      }),
    ).toBe('The skill level C1 is not valid for skill type: Languages');
  });
});
