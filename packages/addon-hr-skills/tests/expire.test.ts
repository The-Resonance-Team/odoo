import { describe, expect, test } from 'bun:test';

import { planExpireIndividualSkills } from '../index';

import { individualSkill } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py
//   _expire_individual_skills :258-295
// Odoo cases: addons/hr_skills/tests/test_employee_skill.py
//   test_archiving_vs_deleting_regular_skill :304-349,
//   test_archiving_vs_deleting_certification :350-372,
//   test_expire_current_certification_with_one_expired_for_the_same_date :553-579.

const TODAY = '2024-06-01';
const YESTERDAY = '2024-05-31';

describe('planExpireIndividualSkills (_expire_individual_skills, :258-295)', () => {
  test('a skill started yesterday or later is removed', () => {
    // test_archiving_vs_deleting_regular_skill: the skill created within the
    // last day is deleted, not archived.
    const plan = planExpireIndividualSkills({
      skills: [individualSkill({ id: 1n, validFrom: TODAY })],
      today: TODAY,
      existingSkills: [],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan).toEqual({ removeIds: [1n], archiveIds: [] });
  });

  test('an already stopped skill is removed', () => {
    // Derived from the source (:258-295): a skill whose stop is yesterday or
    // earlier is unlinked, not archived.
    const plan = planExpireIndividualSkills({
      skills: [individualSkill({ id: 2n, validFrom: '2023-01-01', validTo: YESTERDAY })],
      today: TODAY,
      existingSkills: [],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan).toEqual({ removeIds: [2n], archiveIds: [] });
  });

  // test_expire_current_certification_with_one_expired_for_the_same_date
  // (:553-579): removing a current certification is a delete when an expired
  // certification shares its validity range (the shortened range overlaps it).
  test('a current certification is removed when an expired one has the same range', () => {
    const current = individualSkill({
      id: 5n,
      validFrom: '2022-06-01',
      validTo: '2026-06-01',
      isCertification: true,
    });
    const expired = individualSkill({
      id: 6n,
      validFrom: '2022-06-01',
      validTo: YESTERDAY,
      isCertification: true,
    });
    const plan = planExpireIndividualSkills({
      skills: [current],
      today: TODAY,
      existingSkills: [current, expired],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan).toEqual({ removeIds: [5n], archiveIds: [] });
  });

  test('an older active skill is archived at yesterday', () => {
    // test_archiving_vs_deleting_regular_skill: the skill from the setup is
    // not recent, so removing it writes yesterday as its stop date.
    const skill = individualSkill({ id: 3n, validFrom: '2024-01-01', validTo: null });
    const plan = planExpireIndividualSkills({
      skills: [skill],
      today: TODAY,
      existingSkills: [skill],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan).toEqual({ removeIds: [], archiveIds: [3n] });
  });

  test('an archive candidate that would overlap another skill is removed instead', () => {
    const candidate = individualSkill({ id: 4n, validFrom: '2024-01-01', validTo: null });
    const other = individualSkill({ id: 99n, validFrom: '2024-03-01', validTo: null });
    const plan = planExpireIndividualSkills({
      skills: [candidate],
      today: TODAY,
      existingSkills: [candidate, other],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan).toEqual({ removeIds: [4n], archiveIds: [] });
  });

  test('the plans keep the recordset order', () => {
    const recent = individualSkill({ id: 10n, skillId: 10n, validFrom: TODAY });
    const old = individualSkill({ id: 11n, skillId: 11n, validFrom: '2024-01-01' });
    const stopped = individualSkill({
      id: 12n,
      skillId: 12n,
      validFrom: '2023-01-01',
      validTo: '2024-02-01',
    });
    const plan = planExpireIndividualSkills({
      skills: [recent, old, stopped],
      today: TODAY,
      existingSkills: [recent, old, stopped],
      canEditCertificationValidityPeriod: true,
    });
    expect(plan.removeIds).toEqual([10n, 12n]);
    expect(plan.archiveIds).toEqual([11n]);
  });
});
