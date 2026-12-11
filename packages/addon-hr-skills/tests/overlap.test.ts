import { describe, expect, test } from 'bun:test';

import { checkNotOverlappingRegularSkill, findOverlappingIndividualSkills } from '../index';

import { individualSkill } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
//   _get_overlapping_individual_skill :112-194
//   _check_not_overlapping_regular_skill :66-110
// Odoo cases: addons/hr_skills/tests/test_employee_skill.py
//   test_add_odoo_50_from_2_mar_to_infinite :252-265 (same certificate skipped),
//   test_same_certification_with_different_levels_but_same_dates_can_coexist :455-471,
//   test_duplicate_certifications_in_the_past_are_not_created :472-504,
//   test_rpc_call_editing_range_date_regular_skill :505-552 (overlap refused).

describe('findOverlappingIndividualSkills', () => {
  const certification = individualSkill({
    id: 1n,
    linkedId: 7n,
    skillId: 10n,
    skillLevelId: 100n,
    validFrom: '2024-03-02',
    validTo: null,
    isCertification: true,
  });

  test('a certification matches on linked record, skill, level and exact range', () => {
    // test_add_odoo_50_from_2_mar_to_infinite: the same certificate with the
    // same range already exists, so it is not created again.
    const duplicate = { ...certification, id: 2n };
    const overlapping = findOverlappingIndividualSkills([duplicate], [certification], true);
    expect(overlapping).toEqual([{ existing: certification, newSkills: [duplicate] }]);
  });

  test('a different level with the same dates is allowed', () => {
    // test_same_certification_with_different_levels_but_same_dates_can_coexist.
    const otherLevel = { ...certification, id: 3n, skillLevelId: 101n };
    expect(findOverlappingIndividualSkills([otherLevel], [certification], true)).toEqual([]);
  });

  test('a different range is allowed', () => {
    const otherRange = { ...certification, id: 4n, validFrom: '2024-01-01', validTo: '2024-04-01' };
    expect(findOverlappingIndividualSkills([otherRange], [certification], true)).toEqual([]);
  });

  test('a certification is matched as regular when the validity cannot be edited', () => {
    const otherRange = { ...certification, id: 5n, validFrom: '2024-01-01', validTo: '2024-04-01' };
    const overlapping = findOverlappingIndividualSkills([otherRange], [certification], false);
    expect(overlapping.map((entry) => entry.newSkills)).toEqual([[otherRange]]);
  });

  test('regular skills overlap when the date ranges intersect', () => {
    // test_rpc_call_editing_range_date_regular_skill: A1 [2025-01-15,
    // 2025-03-19] and A2 [2025-03-20, 2025-05-19] do not overlap; extending A1
    // to 2025-04-25 does.
    const a1 = individualSkill({
      id: 10n,
      linkedId: 1n,
      skillId: 12n,
      validFrom: '2025-01-15',
      validTo: '2025-03-19',
    });
    const adjacent = individualSkill({
      id: 11n,
      linkedId: 1n,
      skillId: 12n,
      validFrom: '2025-03-20',
      validTo: '2025-05-19',
    });
    expect(findOverlappingIndividualSkills([adjacent], [a1], true)).toEqual([]);

    const extended = { ...a1, id: 12n, validTo: '2025-04-25' };
    const overlapping = findOverlappingIndividualSkills([extended], [adjacent], true);
    expect(overlapping).toEqual([{ existing: adjacent, newSkills: [extended] }]);
  });

  test('a value never overlaps itself', () => {
    expect(findOverlappingIndividualSkills([certification], [certification], true)).toEqual([]);
  });

  test('different linked records or skills never overlap', () => {
    const otherLinked = { ...certification, id: 6n, linkedId: 8n };
    const otherSkill = { ...certification, id: 7n, skillId: 11n };
    expect(findOverlappingIndividualSkills([otherLinked], [certification], true)).toEqual([]);
    expect(findOverlappingIndividualSkills([otherSkill], [certification], true)).toEqual([]);
  });
});

describe('checkNotOverlappingRegularSkill', () => {
  test('no overlap gives no message', () => {
    expect(checkNotOverlappingRegularSkill([])).toBeNull();
  });

  test('the message names the new skills and the existing record', () => {
    const existing = individualSkill({
      id: 1n,
      displayName: 'English: A2',
      validFrom: '2024-01-01',
      validTo: '2024-12-31',
    });
    const first = individualSkill({ id: 2n, displayName: 'English: B1' });
    const second = individualSkill({ id: 3n, displayName: 'English: C1' });
    expect(checkNotOverlappingRegularSkill([{ existing, newSkills: [first, second] }])).toBe(
      "The following skills can't be created as they overlap or exactly match existing skills:\n" +
        '• English: B1, English: C1 conflicts with the existing skill/certification English: A2 from 2024-01-01 to 2024-12-31',
    );
  });

  test('an open stop date renders as Python False', () => {
    const existing = individualSkill({ id: 1n, displayName: 'English: A2', validTo: null });
    const candidate = individualSkill({ id: 2n, displayName: 'English: B1' });
    expect(checkNotOverlappingRegularSkill([{ existing, newSkills: [candidate] }])).toContain(
      'English: A2 from 2024-01-01 to False',
    );
  });
});
