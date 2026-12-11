import { describe, expect, test } from 'bun:test';

import {
  checkTalentPoolName,
  checkTalentPoolRequired,
  computeTalentCount,
  getDefaultTalentPoolColor,
  getTalentPoolDefaults,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_talent_pool.py.
// _get_default_color :12-13, fields :15-45, _compute_talent_count :47-53.
// Odoo case: odoo-old/addons/hr_recruitment/tests/test_recruitment.py
// (test_talent_pool_count: a talent in pools A and B, a second talent in B).

describe('computeTalentCount (_compute_talent_count, :47-53)', () => {
  test('counts active talents in every pool they belong to', () => {
    const counts = computeTalentCount(
      [1n, 2n, 3n],
      [
        { active: true, talentPoolIds: [1n, 2n] },
        { active: true, talentPoolIds: [2n] },
        { active: true, talentPoolIds: [] },
      ],
    );
    expect(counts.get(1n)).toBe(1);
    expect(counts.get(2n)).toBe(2);
    expect(counts.get(3n)).toBe(0);
  });

  test('archived talents are excluded by the default active test', () => {
    const counts = computeTalentCount(
      [1n],
      [
        { active: false, talentPoolIds: [1n] },
        { active: true, talentPoolIds: [1n] },
      ],
    );
    expect(counts.get(1n)).toBe(1);
  });
});

describe('getDefaultTalentPoolColor (_get_default_color, :12-13)', () => {
  test('maps a uniform draw to the inclusive 1..11 range', () => {
    // randint(1, 11) returns 1..11 inclusive.
    expect(getDefaultTalentPoolColor(0)).toBe(1);
    expect(getDefaultTalentPoolColor(10 / 11)).toBe(11);
    expect(getDefaultTalentPoolColor(0.5)).toBe(6);
  });

  test('clamps the draw to the Odoo range', () => {
    expect(getDefaultTalentPoolColor(0.999)).toBe(11);
    expect(getDefaultTalentPoolColor(1)).toBe(11);
  });
});

describe('checkTalentPoolName (name required=True, :16)', () => {
  test('an empty or missing title is rejected', () => {
    expect(checkTalentPoolName('')).toBe('The talent pool title is required.');
    expect(checkTalentPoolName(null)).toBe('The talent pool title is required.');
    expect(checkTalentPoolName(undefined)).toBe('The talent pool title is required.');
  });

  test('a non-empty title passes, including whitespace', () => {
    // The ORM required check tests falsiness, and a whitespace Char is truthy.
    expect(checkTalentPoolName('Developers')).toBeNull();
    expect(checkTalentPoolName(' ')).toBeNull();
  });
});

describe('checkTalentPoolRequired (hr.applicant._check_talent_pool_required, hr_applicant.py:167-171)', () => {
  // Odoo case: odoo-old/addons/hr_recruitment/tests/test_recruitment_talent_pools.py
  // (test_talent_must_have_at_least_one_pool:380-389): the wizard creates a
  // talent with one pool, then removing every pool raises a ValidationError.

  test('a talent without any pool is rejected', () => {
    // if talent.pool_applicant_id == talent and not talent.talent_pool_ids.
    expect(
      checkTalentPoolRequired({ applicantId: 5n, poolApplicantId: 5n, talentPoolIds: [] }),
    ).toBe('Talent must belong to at least one Talent Pool.');
  });

  test('a talent with at least one pool passes', () => {
    expect(
      checkTalentPoolRequired({ applicantId: 5n, poolApplicantId: 5n, talentPoolIds: [1n] }),
    ).toBeNull();
  });

  test('an application linked to another talent is not constrained', () => {
    // pool_applicant_id == self is false when the talent is another record.
    expect(
      checkTalentPoolRequired({ applicantId: 6n, poolApplicantId: 5n, talentPoolIds: [] }),
    ).toBeNull();
  });

  test('an application without a pool applicant is not constrained', () => {
    // An empty many2one never equals a record.
    expect(
      checkTalentPoolRequired({ applicantId: 6n, poolApplicantId: null, talentPoolIds: [] }),
    ).toBeNull();
    expect(
      checkTalentPoolRequired({ applicantId: null, poolApplicantId: null, talentPoolIds: [] }),
    ).toBeNull();
  });
});

describe('getTalentPoolDefaults (fields :15-45)', () => {
  test('defaults to the current company, the current user and a random color', () => {
    // company_id: env.company, pool_manager: env.user, color: _get_default_color.
    expect(getTalentPoolDefaults({ companyId: 1n, userId: 2n, random: 0 })).toEqual({
      companyId: 1n,
      poolManagerId: 2n,
      color: 1,
    });
  });
});
