import { describe, expect, test } from 'bun:test';

import {
  buildApplicantDoneMessage,
  planMarkDoneNotifications,
  prepareRetryAdditionalValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_survey/models/survey_user_input.py
// _mark_done :11-17 and controllers/main.py :7-12. The addon ships no unit
// test for either; the link tests only exercise them through the ORM.

describe('planMarkDoneNotifications (_mark_done, survey_user_input.py:11-17)', () => {
  test('an applicant answer posts the finished message', () => {
    // :13-16: body = _('The applicant "%s" has finished the survey.', partner_name)
    expect(planMarkDoneNotifications([{ applicantId: 3, partnerName: 'Spyro' }])).toEqual([
      { applicantId: 3, body: 'The applicant "Spyro" has finished the survey.' },
    ]);
  });

  test('answers without an applicant are skipped and order is kept', () => {
    // :14: if user_input.applicant_id
    expect(
      planMarkDoneNotifications([
        { applicantId: 2, partnerName: 'Cynder' },
        { applicantId: null, partnerName: 'Ignitus' },
        { applicantId: 1, partnerName: 'Spyro' },
      ]),
    ).toEqual([
      { applicantId: 2, body: 'The applicant "Cynder" has finished the survey.' },
      { applicantId: 1, body: 'The applicant "Spyro" has finished the survey.' },
    ]);
  });

  test('the message quotes the partner name', () => {
    expect(buildApplicantDoneMessage('Jane Doe')).toBe(
      'The applicant "Jane Doe" has finished the survey.',
    );
  });
});

describe('prepareRetryAdditionalValues (controllers/main.py:7-12)', () => {
  test('the applicant id is added to the retry values', () => {
    // :9-11: if answer.applicant_id: result['applicant_id'] = answer.applicant_id.id
    expect(prepareRetryAdditionalValues({ survey_id: 5 }, 9)).toEqual({
      survey_id: 5,
      applicant_id: 9,
    });
  });

  test('no applicant leaves the values unchanged', () => {
    expect(prepareRetryAdditionalValues({ survey_id: 5 }, null)).toEqual({ survey_id: 5 });
  });

  test('the base values are not mutated', () => {
    const base = { survey_id: 5 };
    prepareRetryAdditionalValues(base, 9);
    expect(base).toEqual({ survey_id: 5 });
  });
});
