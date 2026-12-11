import { describe, expect, test } from 'bun:test';

import { planCreateIndividualSkills } from '../index';
import type { CreateIndividualSkillValues } from '../index';

import { individualSkill } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
//   _create_individual_skills :297-416
// Odoo cases: addons/hr_skills/tests/test_employee_skill.py
//   test_multiple_exact_same_skills_are_deduplicated_before_creation :414-433,
//   test_multiple_same_skill_different_level_are_deduplicated_before_creation
//   :434-454, test_same_certification_with_different_levels_but_same_dates_can_coexist
//   :455-471, test_duplicate_certifications_in_the_past_are_not_created :472-504.

const CERTIFICATION_TYPE = 1000n;
const LANGUAGE_TYPE = 2000n;

function createValues(
  values: Partial<CreateIndividualSkillValues> = {},
): CreateIndividualSkillValues {
  return {
    linkedId: 1n,
    skillId: 10n,
    skillLevelId: 100n,
    skillTypeId: LANGUAGE_TYPE,
    validFrom: '2024-06-01',
    validTo: null,
    ...values,
  };
}

describe('planCreateIndividualSkills (_create_individual_skills, :297-416)', () => {
  test('exact duplicates are created once', () => {
    // test_multiple_exact_same_skills_are_deduplicated_before_creation.
    const first = createValues();
    const second = createValues({ skillLevelId: 101n });
    const plan = planCreateIndividualSkills({
      valsList: [first, second],
      existingSkills: [],
      certificationTypeIds: new Set(),
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.creates).toEqual([first]);
  });

  test('the same skill at different levels is created once', () => {
    // test_multiple_same_skill_different_level_are_deduplicated_before_creation:
    // the dedupe key ignores the level.
    const first = createValues({ skillLevelId: 100n });
    const second = createValues({ skillLevelId: 101n });
    const plan = planCreateIndividualSkills({
      valsList: [first, second],
      existingSkills: [],
      certificationTypeIds: new Set(),
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.creates).toEqual([first]);
  });

  test('an exact existing certification is not created again', () => {
    // test_duplicate_certifications_in_the_past_are_not_created and
    // test_add_odoo_50_from_2_mar_to_infinite.
    const existing = individualSkill({
      id: 50n,
      skillTypeId: CERTIFICATION_TYPE,
      isCertification: true,
      validFrom: '2024-03-02',
      validTo: null,
    });
    const plan = planCreateIndividualSkills({
      valsList: [
        createValues({
          skillTypeId: CERTIFICATION_TYPE,
          validFrom: '2024-03-02',
          validTo: null,
        }),
      ],
      existingSkills: [existing],
      certificationTypeIds: new Set([CERTIFICATION_TYPE]),
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.creates).toEqual([]);
    expect(plan.archiveIds).toEqual([]);
  });

  test('a certification with another level and the same dates is created', () => {
    // test_same_certification_with_different_levels_but_same_dates_can_coexist.
    const existing = individualSkill({
      id: 50n,
      skillTypeId: CERTIFICATION_TYPE,
      isCertification: true,
      skillLevelId: 100n,
      validFrom: '2024-01-01',
      validTo: '2024-12-31',
    });
    const values = createValues({
      skillTypeId: CERTIFICATION_TYPE,
      skillLevelId: 101n,
      validFrom: '2024-01-01',
      validTo: '2024-12-31',
    });
    const plan = planCreateIndividualSkills({
      valsList: [values],
      existingSkills: [existing],
      certificationTypeIds: new Set([CERTIFICATION_TYPE]),
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.creates).toEqual([values]);
  });

  test('a regular skill archives the existing skills of the same link and skill', () => {
    const existing = individualSkill({ id: 50n, linkedId: 1n, skillId: 10n });
    const otherSkill = individualSkill({ id: 51n, linkedId: 1n, skillId: 11n });
    const plan = planCreateIndividualSkills({
      valsList: [createValues()],
      existingSkills: [existing, otherSkill],
      certificationTypeIds: new Set(),
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.archiveIds).toEqual([50n]);
    expect(plan.creates).toHaveLength(1);
  });

  test('certification types are only special when the validity period is editable', () => {
    const existing = individualSkill({
      id: 50n,
      skillTypeId: CERTIFICATION_TYPE,
      isCertification: true,
      validFrom: '2024-03-02',
      validTo: null,
    });
    const values = createValues({
      skillTypeId: CERTIFICATION_TYPE,
      validFrom: '2024-03-02',
      validTo: null,
    });
    const plan = planCreateIndividualSkills({
      valsList: [values],
      existingSkills: [existing],
      certificationTypeIds: new Set([CERTIFICATION_TYPE]),
      canEditCertificationValidityPeriod: false,
    });
    expect(plan.creates).toEqual([values]);
    expect(plan.archiveIds).toEqual([50n]);
  });
});
