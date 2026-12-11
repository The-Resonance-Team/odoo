import { describe, expect, test } from 'bun:test';

import { computeApplicationCount, type SimilarApplicantRow } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py.
// _compute_application_count: :274-316, over the rows of
// _get_similar_applicants_domain(ignore_talent=True): :322-350.

function row(
  id: bigint,
  overrides: Partial<Omit<SimilarApplicantRow, 'id'>> = {},
): SimilarApplicantRow {
  return {
    id,
    emailNormalized: null,
    partnerPhoneSanitized: null,
    linkedinProfile: null,
    poolApplicantId: null,
    ...overrides,
  };
}

describe('computeApplicationCount (_compute_application_count, :274-316)', () => {
  test('duplicate emails match case-insensitively', () => {
    // Odoo test: test_recruitment.py:37-55 (test_duplicate_email). The normalized
    // values are stored fields; 'laurie.POIRET@aol.ru' normalizes like the lower one.
    const dup1 = row(1n, { emailNormalized: 'laurie.poiret@aol.ru' });
    const dup2 = row(2n, { emailNormalized: 'laurie.poiret@aol.ru' });
    const noDup = row(3n, { emailNormalized: 'laure.poiret@aol.ru' });
    const count = (applicant: SimilarApplicantRow, matching: SimilarApplicantRow[]) =>
      computeApplicationCount({ ...applicant, matchingApplicants: matching });

    expect(count(dup1, [dup1, dup2])).toBe(2);
    expect(count(dup2, [dup1, dup2])).toBe(2);
    expect(count(noDup, [noDup])).toBe(1);
  });

  test('similar applicants by mail or phone', () => {
    // Odoo test: test_recruitment.py:57-98 (test_similar_applicants_count).
    // A(abc@, 123) B(456) C(def@, 123) D(abc@, 456) E('') F(ghi@, 789) G().
    const A = row(1n, { emailNormalized: 'abc@odoo.com', partnerPhoneSanitized: '123' });
    const B = row(2n, { partnerPhoneSanitized: '456' });
    const C = row(3n, { emailNormalized: 'def@odoo.com', partnerPhoneSanitized: '123' });
    const D = row(4n, { emailNormalized: 'abc@odoo.com', partnerPhoneSanitized: '456' });
    const E = row(5n, { partnerPhoneSanitized: '' });
    const F = row(6n, { emailNormalized: 'ghi@odoo.com', partnerPhoneSanitized: '789' });
    const G = row(7n);
    const count = (applicant: SimilarApplicantRow, matching: SimilarApplicantRow[]) =>
      computeApplicationCount({ ...applicant, matchingApplicants: matching });

    expect(count(A, [A, C, D])).toBe(3); // A, C, D
    expect(count(B, [B, D])).toBe(2); // B, D
    expect(count(C, [A, C])).toBe(2); // C, A
    expect(count(D, [A, B, D])).toBe(3); // D, A, B
    expect(count(E, [E])).toBe(0); // no value to match on
    expect(count(F, [F])).toBe(1); // F
    expect(count(G, [G])).toBe(0);
  });

  test('archived applications still count', () => {
    // Odoo test: test_recruitment.py:449-487 (test_other_applications_count):
    // the search runs with active_test=False, so archiving or refusing a
    // linked application does not change the count.
    const A1 = row(1n, { emailNormalized: 'test@example.com' });
    const A2 = row(2n, { emailNormalized: 'test@example.com' });
    const A3 = row(3n, { emailNormalized: 'test@example.com' });
    expect(computeApplicationCount({ ...A1, matchingApplicants: [A1, A2, A3] })).toBe(3);
  });

  test('applications sharing a pool applicant count together', () => {
    // :303-304 and :313-314: pool_applicant_map.
    const self = row(1n, { poolApplicantId: 9n });
    const other = row(2n, { poolApplicantId: 9n });
    expect(computeApplicationCount({ ...self, matchingApplicants: [self, other] })).toBe(2);
  });

  test('a talent has no matching rows under ignore_talent', () => {
    // :345-346: domain &= Domain("talent_pool_ids", "=", False); a talent is
    // excluded from its own search.
    expect(
      computeApplicationCount({
        ...row(1n, { emailNormalized: 'abc@odoo.com' }),
        matchingApplicants: [],
      }),
    ).toBe(0);
  });
});
