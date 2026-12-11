import { describe, expect, test } from 'bun:test';

import type { ApplicantSkillRef } from '../index';
import {
  APPLICANT_SKILL_LINKED_FIELD,
  computeApplicantSkillIds,
  getCurrentSkillsByApplicant,
  getEmployeeSkillCreateVals,
  mapApplicantSkillCommands,
  mergeApplicantSkillCommands,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_skills/models/
//   hr_applicant_skill.py _get_current_skills_by_applicant :23-36,
//     _linked_field_name :20-21;
//   hr_applicant.py _compute_current_applicant_skill_ids :39-43,
//     _compute_skill_ids :45-48, _get_employee_create_vals :107-121,
//     _map_applicant_skill_ids_to_other_applicant_skill_ids :123-163,
//     create :190-197, write :199-213.
// Odoo cases: tests/test_applicant_skills.py setUpClass :13-96 (five rows,
// four current), test_duplicate_certifications_in_the_past_are_not_created
// :468-497 (the expired certification stays out while a valid one exists);
// tests/test_recruitment_skills.py
// test_update_skill_on_applicant_with_talent_and_linked_applicants :190-220
// and test_delete_skill_on_applicant_with_talent_and_linked_applicants
// :222-249 (the pool mapping), test_create_employee_from_skilled_applicant
// :351-378.

const TODAY = '2025-01-01';

function row(values: Partial<ApplicantSkillRef> & { id: bigint }): ApplicantSkillRef {
  return {
    applicantId: 1n,
    skillId: 10n,
    skillTypeIsCertification: false,
    validTo: null,
    ...values,
  };
}

describe('getCurrentSkillsByApplicant (hr_applicant_skill.py:23-36)', () => {
  test('keeps the open rows and drops an expired regular row', () => {
    // The Odoo setUp rows: skill 2 level 1 ended in the past, skill 1 level 2
    // open, skill 2 level 2 open, certification level 1 in the future,
    // certification level 2 open. Four of the five rows are current.
    const current = getCurrentSkillsByApplicant(
      // In _order (skill type, level desc): skill 1 level 2, skill 2 level 2,
      // skill 2 level 1 (expired), certification level 2, certification level 1
      // (future).
      [
        row({ id: 2n, skillId: 10n }),
        row({ id: 3n, skillId: 20n }),
        row({ id: 1n, skillId: 20n, validTo: '2024-09-30' }),
        row({ id: 5n, skillId: 30n, skillTypeIsCertification: true }),
        row({ id: 4n, skillId: 30n, skillTypeIsCertification: true, validTo: '2025-09-01' }),
      ],
      TODAY,
    );
    // Group order follows first occurrence; within the certification group
    // the rows keep _order (level 2 before level 1).
    expect(current.get(1n)).toEqual([2n, 3n, 5n, 4n]);
  });

  test('valid_to today is still valid (>= today)', () => {
    const current = getCurrentSkillsByApplicant([row({ id: 8n, validTo: TODAY })], TODAY);
    expect(current.get(1n)).toEqual([8n]);
  });

  test('a regular skill with only expired rows is dropped', () => {
    const current = getCurrentSkillsByApplicant([row({ id: 7n, validTo: '2024-12-31' })], TODAY);
    expect(current.get(1n)).toEqual([]);
  });

  test('an expired certification with no valid row keeps the single latest stop date', () => {
    // max(applicant_skills, key=valid_to) returns one record, the first on a
    // tie (unlike the employee helper, which keeps every row of the max date).
    const current = getCurrentSkillsByApplicant(
      [
        row({ id: 20n, skillTypeIsCertification: true, validTo: '2024-02-01' }),
        row({ id: 21n, skillTypeIsCertification: true, validTo: '2024-05-01' }),
        row({ id: 22n, skillTypeIsCertification: true, validTo: '2024-05-01' }),
        row({ id: 23n, skillTypeIsCertification: true, validTo: '2024-01-01' }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([21n]);
  });

  test('a certification with a valid row keeps only the valid rows', () => {
    const current = getCurrentSkillsByApplicant(
      [
        row({ id: 30n, skillTypeIsCertification: true, validTo: '2024-05-01' }),
        row({ id: 31n, skillTypeIsCertification: true, validTo: '2025-05-01' }),
        row({ id: 32n, skillTypeIsCertification: true }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([31n, 32n]);
  });

  test('groups per applicant and per skill; a missing applicant stays empty', () => {
    const current = getCurrentSkillsByApplicant(
      [
        row({ id: 40n, applicantId: 1n, skillId: 10n }),
        row({ id: 41n, applicantId: 2n, skillId: 10n }),
        row({ id: 42n, applicantId: 1n, skillId: 10n }),
      ],
      TODAY,
    );
    expect(current.get(1n)).toEqual([40n, 42n]);
    expect(current.get(2n)).toEqual([41n]);
    expect(current.get(3n)).toBeUndefined();
  });

  test('the linked field is applicant_id', () => {
    expect(APPLICANT_SKILL_LINKED_FIELD).toBe('applicant_id');
  });
});

describe('computeApplicantSkillIds (_compute_skill_ids, :45-48)', () => {
  test('is the recordset union of the skill ids: unique, first-seen order', () => {
    expect(
      computeApplicantSkillIds([{ skillId: 10n }, { skillId: 20n }, { skillId: 10n }]),
    ).toEqual([10n, 20n]);
  });

  test('no rows is empty', () => {
    expect(computeApplicantSkillIds([])).toEqual([]);
  });
});

describe('mergeApplicantSkillCommands (create :190-197, write :199-213)', () => {
  test('the current commands are prepended to the applicant commands', () => {
    expect(mergeApplicantSkillCommands(['current'], ['stored', 'other'])).toEqual([
      'current',
      'stored',
      'other',
    ]);
  });

  test('a missing side is empty', () => {
    expect(mergeApplicantSkillCommands([], ['stored'])).toEqual(['stored']);
    expect(mergeApplicantSkillCommands(['current'], [])).toEqual(['current']);
  });
});

describe('mapApplicantSkillCommands (:123-163)', () => {
  const sourceSkills = [
    { id: 1n, skillId: 10n, skillTypeId: 100n },
    { id: 2n, skillId: 20n, skillTypeId: 100n },
  ];
  const otherSkills = [{ id: 11n, skillId: 10n }];

  test('update maps to the other row, or creates the skill it lacks', () => {
    expect(
      mapApplicantSkillCommands({
        sourceSkills,
        otherSkills,
        commands: [
          { operation: 'update', id: 1n, values: { skillLevelId: 5n } },
          { operation: 'update', id: 2n, values: { skillLevelId: 6n } },
        ],
      }),
    ).toEqual([
      { operation: 'update', id: 11n, values: { skillLevelId: 5n } },
      {
        operation: 'create',
        values: { skillId: 20n, skillTypeId: 100n, skillLevelId: 6n },
      },
    ]);
  });

  test('delete maps to the other row, or is dropped when it has none', () => {
    expect(
      mapApplicantSkillCommands({
        sourceSkills,
        otherSkills,
        commands: [
          { operation: 'delete', id: 1n },
          { operation: 'delete', id: 2n },
        ],
      }),
    ).toEqual([{ operation: 'delete', id: 11n }]);
  });

  test('other commands pass through unchanged', () => {
    expect(
      mapApplicantSkillCommands({
        sourceSkills,
        otherSkills,
        commands: [{ operation: 'passthrough', command: [4, 99n] }],
      }),
    ).toEqual([{ operation: 'passthrough', command: [4, 99n] }]);
  });

  test('a command naming a row outside the source throws like the Odoo KeyError', () => {
    expect(() =>
      mapApplicantSkillCommands({
        sourceSkills,
        otherSkills,
        commands: [{ operation: 'update', id: 9n, values: { skillLevelId: 5n } }],
      }),
    ).toThrow();
  });
});

describe('getEmployeeSkillCreateVals (_get_employee_create_vals, :107-121)', () => {
  test('copies skill, type and level for every applicant skill', () => {
    // Odoo case: test_create_employee_from_skilled_applicant :351-378 compares
    // the applicant skills with the created employee skills.
    expect(
      getEmployeeSkillCreateVals([
        { skillId: 10n, skillLevelId: 1n, skillTypeId: 100n },
        { skillId: 20n, skillLevelId: 3n, skillTypeId: 100n },
      ]),
    ).toEqual([
      { skillId: 10n, skillLevelId: 1n, skillTypeId: 100n },
      { skillId: 20n, skillLevelId: 3n, skillTypeId: 100n },
    ]);
  });
});
