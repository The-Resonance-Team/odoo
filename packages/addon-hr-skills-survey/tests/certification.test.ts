import { describe, expect, test } from 'bun:test';

import { CERTIFICATION_VALIDITY_MONTHS_DEFAULT, computeCertificationDateEnd } from '../index';

// Odoo 20 source:
//   odoo-old/addons/hr_skills_survey/models/survey_survey.py:9-12 (the field),
//   odoo-old/addons/hr_skills_survey/models/survey_user.py:52,57 (date_end).
// Odoo cases: odoo-old/addons/hr_skills_survey/tests/test_certification_flow.py
//   :68 (3 months), :71-81 (1 and 6 months, then never), :105 (9 months).

describe('CERTIFICATION_VALIDITY_MONTHS_DEFAULT', () => {
  test('an unset validity is 0, which never expires', () => {
    // An Odoo Integer without a default reads as 0 (:11-12).
    expect(CERTIFICATION_VALIDITY_MONTHS_DEFAULT).toBe(0);
  });
});

describe('computeCertificationDateEnd (:57)', () => {
  test('a 3-month validity ends three months after the start', () => {
    // test_certification_flow :68.
    expect(computeCertificationDateEnd('2024-03-20', 3)).toBe('2024-06-20');
  });

  test('zero validity never expires', () => {
    expect(computeCertificationDateEnd('2024-03-20', 0)).toBeNull();
  });

  test('the test validity loop: 1 and 6 months, then never', () => {
    // test_resume_line_creation_with_user :71-81.
    expect(computeCertificationDateEnd('2024-03-20', 1)).toBe('2024-04-20');
    expect(computeCertificationDateEnd('2024-03-20', 6)).toBe('2024-09-20');
    expect(computeCertificationDateEnd('2024-03-20', 0)).toBeNull();
  });

  test('a 9-month validity ends nine months after the start', () => {
    // :105.
    expect(computeCertificationDateEnd('2024-03-20', 9)).toBe('2024-12-20');
  });

  test('month arithmetic clamps to the target month end and wraps the year', () => {
    expect(computeCertificationDateEnd('2024-01-31', 1)).toBe('2024-02-29');
    expect(computeCertificationDateEnd('2023-01-31', 1)).toBe('2023-02-28');
    expect(computeCertificationDateEnd('2023-11-30', 3)).toBe('2024-02-29');
  });

  test('a negative validity shifts backwards', () => {
    expect(computeCertificationDateEnd('2024-03-31', -1)).toBe('2024-02-29');
  });
});
