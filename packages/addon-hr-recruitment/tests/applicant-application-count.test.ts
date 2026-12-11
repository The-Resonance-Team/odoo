import { describe, expect, test } from 'bun:test';

import { computeApplicationCount } from '../index';
import type { SimilarApplicantRow } from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_applicant.py
// _compute_application_count: :274-316. Odoo cases:
// addons/hr_recruitment/tests/test_recruitment.py:37-98 (duplicate email and
// similar applicants) and :449-478 (other applications count).

function row(
  id: bigint,
  fields: Partial<Omit<SimilarApplicantRow, 'id'>> = {},
): SimilarApplicantRow {
  return {
    id,
    emailNormalized: null,
    partnerPhoneSanitized: null,
    linkedinProfile: null,
    poolApplicantId: null,
    ...fields,
  };
}

function countFor(
  applicant: SimilarApplicantRow,
  matchingApplicants: SimilarApplicantRow[],
): number {
  return computeApplicationCount({
    emailNormalized: applicant.emailNormalized,
    partnerPhoneSanitized: applicant.partnerPhoneSanitized,
    linkedinProfile: applicant.linkedinProfile,
    poolApplicantId: applicant.poolApplicantId,
    matchingApplicants,
  });
}

describe('computeApplicationCount (_compute_application_count, :274-316)', () => {
  test('duplicate emails are matched case-insensitively', () => {
    // test_recruitment.py:37-55: both normalized forms are the same email.
    const dup1 = row(1n, { emailNormalized: 'laurie.poiret@aol.ru' });
    const dup2 = row(2n, { emailNormalized: 'laurie.poiret@aol.ru' });
    const noDup = row(3n, { emailNormalized: 'laure.poiret@aol.ru' });

    expect(countFor(dup1, [dup1, dup2])).toBe(2);
    expect(countFor(dup2, [dup1, dup2])).toBe(2);
    expect(countFor(noDup, [noDup])).toBe(1);
  });

  test('similar applicants match by email or phone', () => {
    // test_recruitment.py:57-98: A-G and their counts 3, 2, 2, 3, 0, 1, 0.
    const A = row(1n, { emailNormalized: 'abc@odoo.com', partnerPhoneSanitized: '123' });
    const B = row(2n, { partnerPhoneSanitized: '456' });
    const C = row(3n, { emailNormalized: 'def@odoo.com', partnerPhoneSanitized: '123' });
    const D = row(4n, { emailNormalized: 'abc@odoo.com', partnerPhoneSanitized: '456' });
    const E = row(5n, { partnerPhoneSanitized: '' });
    const F = row(6n, { emailNormalized: 'ghi@odoo.com', partnerPhoneSanitized: '789' });
    const G = row(7n);
    const all = [A, B, C, D, E, F, G];

    expect(countFor(A, all)).toBe(3); // A, C, D
    expect(countFor(B, all)).toBe(2); // B, D
    expect(countFor(C, all)).toBe(2); // C, A
    expect(countFor(D, all)).toBe(3); // D, A, B
    expect(countFor(E, all)).toBe(0); // no usable data
    expect(countFor(F, all)).toBe(1); // F
    expect(countFor(G, all)).toBe(0);
  });

  test('archived and refused applications still count', () => {
    // test_recruitment.py:449-478: archiving or refusing A2/A3 leaves A1 at 3.
    // active and refuse_reason are not part of the search fields used here.
    const rows = [
      row(1n, { emailNormalized: 'test@example.com' }),
      row(2n, { emailNormalized: 'test@example.com' }),
      row(3n, { emailNormalized: 'test@example.com' }),
    ];

    for (const applicant of rows) {
      expect(countFor(applicant, rows)).toBe(3);
    }
  });

  test('a shared pool applicant counts once', () => {
    // :294-306: pool_applicant_map groups ids by pool_applicant_id.
    const talent = row(1n, { poolApplicantId: 1n });
    const copy = row(2n, { poolApplicantId: 1n });
    expect(countFor(copy, [talent, copy])).toBe(2);
  });

  test('no matching applicant counts zero', () => {
    expect(countFor(row(1n), [row(1n)])).toBe(0);
  });
});
