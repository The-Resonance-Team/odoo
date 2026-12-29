import { describe, expect, test } from 'bun:test';

import { planCertificationResumeLines } from '../index';
import type { CertificationResumeLineInput } from '../index';

// Odoo 20 source: odoo-old/addons/hr_skills_survey/models/survey_user.py
//   _mark_done :13-66.
// Odoo cases: odoo-old/addons/hr_skills_survey/tests/test_certification_flow.py
//   test_resume_line_creation_with_user :41-105,
//   test_resume_line_creation_employee_without_user :107-128.
// The searches, the create/write, the xmlid resolution and the
// html2plaintext conversion are the caller's.

const TODAY = '2024-03-20';
const USER_PARTNER = 10n;
const WORK_CONTACT = 11n;

const CERTIFICATION = {
  surveyId: 1n,
  certification: true,
  title: 'Test Certification',
  certificationValidityMonths: 3,
  descriptionPlaintext: 'Description',
};

const SECOND_CERTIFICATION = {
  ...CERTIFICATION,
  surveyId: 2n,
  title: 'Second Certification',
  certificationValidityMonths: 9,
  descriptionPlaintext: 'Description 2',
};

function input(
  overrides: Partial<CertificationResumeLineInput> = {},
): CertificationResumeLineInput {
  return {
    userInputs: [{ surveyId: 1n, partnerId: USER_PARTNER, scoringSuccess: true }],
    surveys: [CERTIFICATION],
    employees: [{ employeeId: 5n, relatedPartnerIds: [USER_PARTNER, WORK_CONTACT] }],
    existingLines: [],
    lineTypeId: 3n,
    today: TODAY,
    ...overrides,
  };
}

const LINE = {
  employeeId: 5n,
  name: 'Test Certification',
  dateStart: TODAY,
  dateEnd: '2024-06-20',
  description: 'Description',
  lineTypeId: 3n,
  surveyId: 1n,
};

describe('planCertificationResumeLines (_mark_done, :13-66)', () => {
  test('a passed certification creates the resume line (employee with a user)', () => {
    // test_resume_line_creation_with_user :60-68.
    expect(planCertificationResumeLines(input())).toEqual({ creates: [LINE], updates: [] });
  });

  test('an employee without a user is found through the work contact', () => {
    // test_resume_line_creation_employee_without_user :112-128.
    expect(
      planCertificationResumeLines(
        input({
          userInputs: [{ surveyId: 1n, partnerId: WORK_CONTACT, scoringSuccess: true }],
          employees: [{ employeeId: 5n, relatedPartnerIds: [WORK_CONTACT] }],
        }),
      ),
    ).toEqual({ creates: [LINE], updates: [] });
  });

  test('a failed certification creates nothing', () => {
    expect(
      planCertificationResumeLines(
        input({ userInputs: [{ surveyId: 1n, partnerId: USER_PARTNER, scoringSuccess: false }] }),
      ),
    ).toEqual({ creates: [], updates: [] });
  });

  test('a non-certification survey creates nothing', () => {
    expect(
      planCertificationResumeLines(
        input({ surveys: [{ ...CERTIFICATION, certification: false }] }),
      ),
    ).toEqual({ creates: [], updates: [] });
  });

  test('an input partner unrelated to the employee matches nobody', () => {
    expect(
      planCertificationResumeLines(
        input({ userInputs: [{ surveyId: 1n, partnerId: 99n, scoringSuccess: true }] }),
      ),
    ).toEqual({ creates: [], updates: [] });
  });

  test('redoing a certification updates the existing line', () => {
    // test_resume_line_creation_with_user :69-81: one line, new date_end.
    const existingLines = [{ lineId: 7n, employeeId: 5n, surveyId: 1n }];
    const plan = planCertificationResumeLines(
      input({
        surveys: [{ ...CERTIFICATION, certificationValidityMonths: 1 }],
        existingLines,
      }),
    );
    expect(plan).toEqual({
      creates: [],
      updates: [{ lineIds: [7n], values: { ...LINE, dateEnd: '2024-04-20' } }],
    });
  });

  test('a zero validity clears the end date and an empty description', () => {
    // :76-82: the last loop step writes validity False and description ''.
    const plan = planCertificationResumeLines(
      input({
        surveys: [{ ...CERTIFICATION, certificationValidityMonths: 0, descriptionPlaintext: '' }],
        existingLines: [{ lineId: 7n, employeeId: 5n, surveyId: 1n }],
      }),
    );
    expect(plan.updates[0]).toEqual({
      lineIds: [7n],
      values: { ...LINE, dateEnd: null, description: '' },
    });
  });

  test('every line of the employee and survey group is written', () => {
    const plan = planCertificationResumeLines(
      input({
        surveys: [{ ...CERTIFICATION, certificationValidityMonths: 1 }],
        existingLines: [
          { lineId: 8n, employeeId: 5n, surveyId: 1n },
          { lineId: 7n, employeeId: 5n, surveyId: 1n },
        ],
      }),
    );
    expect(plan.updates).toHaveLength(1);
    expect(plan.updates[0]?.lineIds).toEqual([8n, 7n]);
  });

  test('a batch of two certifications creates one line per survey', () => {
    // :83-105: the two user inputs are marked done in one call.
    const plan = planCertificationResumeLines(
      input({
        userInputs: [
          { surveyId: 1n, partnerId: USER_PARTNER, scoringSuccess: true },
          { surveyId: 2n, partnerId: USER_PARTNER, scoringSuccess: true },
        ],
        surveys: [CERTIFICATION, SECOND_CERTIFICATION],
      }),
    );
    expect(plan.creates.map((line) => [line.surveyId, line.dateEnd])).toEqual([
      [1n, '2024-06-20'],
      [2n, '2024-12-20'],
    ]);
  });

  test('a survey repeated for the same employee yields one line', () => {
    // user_inputs.survey_id is a recordset: repeated surveys collapse.
    const plan = planCertificationResumeLines(
      input({
        userInputs: [
          { surveyId: 1n, partnerId: USER_PARTNER, scoringSuccess: true },
          { surveyId: 1n, partnerId: WORK_CONTACT, scoringSuccess: true },
        ],
      }),
    );
    expect(plan.creates).toHaveLength(1);
  });

  test('two employees sharing a partner both get the line', () => {
    const plan = planCertificationResumeLines(
      input({
        employees: [
          { employeeId: 5n, relatedPartnerIds: [USER_PARTNER] },
          { employeeId: 6n, relatedPartnerIds: [USER_PARTNER] },
        ],
      }),
    );
    expect(plan.creates.map((line) => line.employeeId)).toEqual([5n, 6n]);
  });

  test('an existing line of another survey is left alone', () => {
    const plan = planCertificationResumeLines(
      input({ existingLines: [{ lineId: 9n, employeeId: 5n, surveyId: 2n }] }),
    );
    expect(plan).toEqual({ creates: [LINE], updates: [] });
  });

  test('a missing resume type reference is a null line type', () => {
    expect(
      planCertificationResumeLines(input({ lineTypeId: null })).creates[0]?.lineTypeId,
    ).toBeNull();
  });

  test('an input referencing an unknown survey throws', () => {
    // Odoo would raise a MissingError reading survey_id.
    expect(() => planCertificationResumeLines(input({ surveys: [] }))).toThrow('unknown survey 1');
  });
});
