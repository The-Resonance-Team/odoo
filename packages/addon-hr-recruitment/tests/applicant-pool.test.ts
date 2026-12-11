import { describe, expect, test } from 'bun:test';

import {
  checkTalentPoolRequired,
  computeIsApplicantInPool,
  computeIsPool,
  computeTalentPoolCount,
  type InPoolApplicantValues,
  type SimilarApplicantValues,
  type TalentPoolCountValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _check_talent_pool_required: :167-171, _compute_talent_pool_count: :180-228,
// _compute_is_pool: :318-320, _compute_is_applicant_in_pool: :352-394.

describe('checkTalentPoolRequired (_check_talent_pool_required, :167-171)', () => {
  test('a talent without a pool is rejected with the constraint message', () => {
    // Odoo test: test_recruitment_talent_pools.py:380-390, clearing
    // talent_pool_ids of a talent raises ValidationError.
    expect(checkTalentPoolRequired({ id: 10n, poolApplicantId: 10n, talentPoolIds: [] })).toBe(
      'Talent must belong to at least one Talent Pool.',
    );
  });

  test('a talent with a pool passes', () => {
    expect(
      checkTalentPoolRequired({ id: 10n, poolApplicantId: 10n, talentPoolIds: [3n] }),
    ).toBeNull();
  });

  test('an application linked to another pool applicant passes', () => {
    expect(checkTalentPoolRequired({ id: 10n, poolApplicantId: 4n, talentPoolIds: [] })).toBeNull();
  });
});

describe('computeIsPool (_compute_is_pool, :318-320)', () => {
  test('is_pool_applicant is the truthiness of talent_pool_ids', () => {
    // :319: applicant.is_pool_applicant = applicant.talent_pool_ids
    expect(computeIsPool([])).toBe(false);
    expect(computeIsPool([3n])).toBe(true);
  });
});

function countValues(overrides: Partial<TalentPoolCountValues>): TalentPoolCountValues {
  return {
    isApplicantInPool: true,
    poolApplicantTalentCount: null,
    emailFrom: null,
    emailNormalized: null,
    partnerPhoneSanitized: null,
    linkedinProfile: null,
    inPoolApplicants: [],
    ...overrides,
  };
}

// The in-pool talent B of test_recruitment.py:100-163: two materialized fields
// (email, phone, linkedin) and the count of its pool applicant's pools.
const talentB: InPoolApplicantValues = {
  emailNormalized: 'def@example.com',
  partnerPhoneSanitized: '6789',
  linkedinProfile: 'linkedin/b',
  poolTalentCount: 2,
};

describe('computeTalentPoolCount (_compute_talent_pool_count, :180-228)', () => {
  // Odoo test: test_recruitment.py:100-163 (test_talent_pool_count).
  test('a talent counts its own pools', () => {
    // t_A: pool_applicant_id is itself, talent_pool_ids has 2 pools.
    expect(countValues({ poolApplicantTalentCount: 2 })).toEqual({
      isApplicantInPool: true,
      poolApplicantTalentCount: 2,
      emailFrom: null,
      emailNormalized: null,
      partnerPhoneSanitized: null,
      linkedinProfile: null,
      inPoolApplicants: [],
    });
    expect(computeTalentPoolCount(countValues({ poolApplicantTalentCount: 2 }))).toBe(2);
    expect(computeTalentPoolCount(countValues({ poolApplicantTalentCount: 1 }))).toBe(1);
  });

  test('a direct link counts the pools of its pool applicant', () => {
    // A: pool_applicant_id = t_A, which is in 2 pools.
    expect(computeTalentPoolCount(countValues({ poolApplicantTalentCount: 2 }))).toBe(2);
  });

  test('a direct link with no pool counts zero', () => {
    // :198 assigns len(talent_pool_ids); the record is not reprocessed as
    // indirect even when the count is falsy.
    expect(computeTalentPoolCount(countValues({ poolApplicantTalentCount: 0 }))).toBe(0);
  });

  test('an indirect email link takes the in-pool count', () => {
    // C: same email as the in-pool B.
    expect(
      computeTalentPoolCount(
        countValues({
          emailFrom: 'def@example.com',
          emailNormalized: 'def@example.com',
          inPoolApplicants: [talentB],
        }),
      ),
    ).toBe(2);
  });

  test('an indirect phone link takes the in-pool count', () => {
    // D: same sanitized phone as B.
    expect(
      computeTalentPoolCount(
        countValues({ partnerPhoneSanitized: '6789', inPoolApplicants: [talentB] }),
      ),
    ).toBe(2);
  });

  test('an indirect linkedin link takes the in-pool count', () => {
    // E: same linkedin as B.
    expect(
      computeTalentPoolCount(
        countValues({ linkedinProfile: 'linkedin/b', inPoolApplicants: [talentB] }),
      ),
    ).toBe(2);
  });

  test('an application with no link counts zero', () => {
    // F: no shared value, and the search excludes non-pool rows.
    expect(
      computeTalentPoolCount(
        countValues({
          emailFrom: 'not_linked@example.com',
          emailNormalized: 'not_linked@example.com',
          partnerPhoneSanitized: '00000',
          linkedinProfile: 'linkedin/not_linked',
        }),
      ),
    ).toBe(0);
  });

  test('an application outside a pool counts zero', () => {
    // :187-188: (self - pool_applicants).talent_pool_count = 0
    expect(computeTalentPoolCount(countValues({ isApplicantInPool: false }))).toBe(0);
  });

  test('the email branch also requires email_from', () => {
    // :221: if applicant.email_from and in_pool_emails[email_normalized]
    expect(
      computeTalentPoolCount(
        countValues({ emailNormalized: 'def@example.com', inPoolApplicants: [talentB] }),
      ),
    ).toBe(0);
  });

  test('the last in-pool row wins for a shared key', () => {
    // :214 assigns into a defaultdict: a later row overwrites an earlier one.
    expect(
      computeTalentPoolCount(
        countValues({
          emailFrom: 'def@example.com',
          emailNormalized: 'def@example.com',
          inPoolApplicants: [talentB, { ...talentB, poolTalentCount: 5 }],
        }),
      ),
    ).toBe(5);
  });
});

function matchValues(overrides: Partial<SimilarApplicantValues>): SimilarApplicantValues {
  return {
    emailNormalized: null,
    partnerPhoneSanitized: null,
    linkedinProfile: null,
    ...overrides,
  };
}

describe('computeIsApplicantInPool (_compute_is_applicant_in_pool, :352-394)', () => {
  // Odoo test: test_recruitment.py:165-254
  // (test_compute_and_search_is_applicant_in_pool).
  const inPoolB = matchValues({
    emailNormalized: 'otherTalentEmail@example.com',
    partnerPhoneSanitized: '1234',
    linkedinProfile: 'linkedin.com/in/applicant',
  });

  test('a talent is directly in a pool', () => {
    // A: talent_pool_ids set.
    expect(
      computeIsApplicantInPool({
        ...matchValues({}),
        talentPoolIds: [1n],
        poolApplicantId: null,
        inPoolApplicants: [],
      }),
    ).toBe(true);
  });

  test('an application with a pool applicant is directly in a pool', () => {
    // B and H: pool_applicant_id set.
    expect(
      computeIsApplicantInPool({
        ...matchValues({}),
        talentPoolIds: [],
        poolApplicantId: 1n,
        inPoolApplicants: [],
      }),
    ).toBe(true);
  });

  test('a shared email links indirectly', () => {
    // C.
    expect(
      computeIsApplicantInPool({
        ...matchValues({ emailNormalized: 'otherTalentEmail@example.com' }),
        talentPoolIds: [],
        poolApplicantId: null,
        inPoolApplicants: [inPoolB],
      }),
    ).toBe(true);
  });

  test('a shared phone links indirectly', () => {
    // D.
    expect(
      computeIsApplicantInPool({
        ...matchValues({ partnerPhoneSanitized: '1234' }),
        talentPoolIds: [],
        poolApplicantId: null,
        inPoolApplicants: [inPoolB],
      }),
    ).toBe(true);
  });

  test('a shared linkedin links indirectly', () => {
    // E.
    expect(
      computeIsApplicantInPool({
        ...matchValues({ linkedinProfile: 'linkedin.com/in/applicant' }),
        talentPoolIds: [],
        poolApplicantId: null,
        inPoolApplicants: [inPoolB],
      }),
    ).toBe(true);
  });

  test('a different applicant is not in a pool', () => {
    // F.
    expect(
      computeIsApplicantInPool({
        ...matchValues({
          emailNormalized: 'differentEmail@example.com',
          partnerPhoneSanitized: '9876',
          linkedinProfile: 'linkedin.com/in/NotAnApplicant',
        }),
        talentPoolIds: [],
        poolApplicantId: null,
        inPoolApplicants: [inPoolB],
      }),
    ).toBe(false);
  });

  test('unset values never match the in-pool sets', () => {
    // :380-386 compares None against sets that only hold truthy values.
    expect(
      computeIsApplicantInPool({
        ...matchValues({}),
        talentPoolIds: [],
        poolApplicantId: null,
        inPoolApplicants: [inPoolB],
      }),
    ).toBe(false);
  });
});
