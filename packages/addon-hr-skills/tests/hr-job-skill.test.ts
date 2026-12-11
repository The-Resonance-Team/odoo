import { describe, expect, test } from 'bun:test';
import {
  JOB_SKILL_LINKED_FIELD,
  JOB_SKILL_REC_NAME,
  canEditJobSkillCertificationValidityPeriod,
  computeIndividualSkillDisplayName,
  computeSkillId,
  computeValidFromDefault,
  getDefaultSkillTypeId,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_job_skill.py
//   _rec_name :10, job_id :12-17, _linked_field_name :19-20,
//   _can_edit_certification_validity_period :22-23;
// and the hr.individual.skill.mixin defaults it inherits:
//   _default_skill_type_id :42-45, valid_from default :56,
//   _compute_skill_id :233-239, _compute_display_name :250-252.
// The certificate context is set by hr_skills/views/hr_views.xml:128.
// Odoo case: tests/test_certification_activities.py:78 compares
// job_skill_ids.display_name with the activity summaries.

describe('hr.job.skill identity', () => {
  test('the rec name is the skill', () => {
    expect(JOB_SKILL_REC_NAME).toBe('skill_id');
  });

  test('the linked field is the job', () => {
    expect(JOB_SKILL_LINKED_FIELD).toBe('job_id');
  });

  test("a job skill cannot edit a certification's validity period", () => {
    expect(canEditJobSkillCertificationValidityPeriod()).toBe(false);
  });
});

describe('computeValidFromDefault (valid_from default, mixin :56)', () => {
  test('the context today is the default', () => {
    expect(computeValidFromDefault('2026-12-11')).toBe('2026-12-11');
  });
});

describe('getDefaultSkillTypeId (_default_skill_type_id, mixin :42-45)', () => {
  const types = [
    { id: 1n, isCertification: false },
    { id: 2n, isCertification: true },
    { id: 3n, isCertification: false },
  ];

  test('without the certificate context the first type is used', () => {
    expect(getDefaultSkillTypeId({ certificateSkill: false, skillTypes: types })).toBe(1n);
  });

  test('the certificate context picks the first certification type', () => {
    expect(getDefaultSkillTypeId({ certificateSkill: true, skillTypes: types })).toBe(2n);
  });

  test('no matching type leaves it empty', () => {
    expect(getDefaultSkillTypeId({ certificateSkill: true, skillTypes: [] })).toBeNull();
    expect(
      getDefaultSkillTypeId({
        certificateSkill: true,
        skillTypes: [{ id: 1n, isCertification: false }],
      }),
    ).toBeNull();
  });
});

describe('computeSkillId (_compute_skill_id, mixin :233-239)', () => {
  test('the first skill of the type is selected', () => {
    expect(computeSkillId(7n, [4n, 5n])).toBe(4n);
  });

  test('a type without skills or no type leaves it empty', () => {
    expect(computeSkillId(7n, [])).toBeNull();
    expect(computeSkillId(null, [4n])).toBeNull();
  });
});

describe('computeIndividualSkillDisplayName (_compute_display_name, mixin :250-252)', () => {
  // tests/test_certification_activities.py:44-78: the job skills are
  // "Certification 1: Half Certified" and "Certification 2: Fully Certified",
  // and the activity summaries are built with the same format
  // (hr_employee.py:76).
  test('the display name is "skill: level"', () => {
    expect(
      computeIndividualSkillDisplayName({
        skillName: 'Certification 1',
        skillLevelName: 'Half Certified',
      }),
    ).toBe('Certification 1: Half Certified');
  });
});
