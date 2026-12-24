import { describe, expect, test } from 'bun:test';

import {
  buildApplicantInviteMessage,
  computeRecruitmentInviteSubject,
  planApplicantMailSend,
  planPrepareApplicantAnswers,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// :150-208. Odoo tests: tests/test_recruitment_survey.py (test_send_survey,
// test_bulk_send_surveys) assert the answers and recipients through the ORM.

describe('planPrepareApplicantAnswers (_prepare_answers, :150-170)', () => {
  test('one new answer per applicant, with the applicant id set', () => {
    // :157-168: _create_answer(partner=..., check_attempts=False,
    // **self._get_answers_values()) then write applicant_id.
    expect(
      planPrepareApplicantAnswers({
        applicants: [
          { applicantId: 1, partnerId: 8, surveyId: 5 },
          { applicantId: 2, partnerId: 8, surveyId: 5 },
        ],
        answerValues: { deadline: new Date('2026-03-16T10:00:00Z') },
      }),
    ).toEqual([
      {
        applicantId: 1,
        surveyId: 5,
        partnerId: 8,
        checkAttempts: false,
        values: { deadline: new Date('2026-03-16T10:00:00Z'), applicant_id: 1 },
      },
      {
        applicantId: 2,
        surveyId: 5,
        partnerId: 8,
        checkAttempts: false,
        values: { deadline: new Date('2026-03-16T10:00:00Z'), applicant_id: 2 },
      },
    ]);
  });

  test('the applicant id wins over a value from the answers values', () => {
    // :166-168: the write happens after the create.
    const plan = planPrepareApplicantAnswers({
      applicants: [{ applicantId: 3, partnerId: null, surveyId: null }],
      answerValues: { applicant_id: 999 },
    });
    expect(plan[0]?.values.applicant_id).toBe(3);
  });

  test('the answers values are not mutated', () => {
    const answerValues = { deadline: null };
    planPrepareApplicantAnswers({
      applicants: [{ applicantId: 1, partnerId: 8, surveyId: 5 }],
      answerValues,
    });
    expect(answerValues).toEqual({ deadline: null });
  });
});

describe('action_invite message (:172-187)', () => {
  test('the message names the survey and partner links', () => {
    // :180-183: _('The survey %(survey_link)s has been sent to
    // %(partner_link)s')
    expect(
      buildApplicantInviteMessage({
        surveyLink: '<a>Interview</a>',
        partnerLink: '<a>Spyro</a>',
      }),
    ).toBe('The survey <a>Interview</a> has been sent to <a>Spyro</a>');
  });
});

describe('computeRecruitmentInviteSubject (_compute_subject, :189-198)', () => {
  test('an existing subject is kept', () => {
    // :192-193: if invite.subject: continue
    expect(
      computeRecruitmentInviteSubject({
        subject: 'Hello',
        surveyIds: [5],
        singleSurveyDisplayName: 'Interview',
      }),
    ).toBe('Hello');
  });

  test('a single survey is named', () => {
    // :195-196: _("Interview Invitation: %(survey_name)s")
    expect(
      computeRecruitmentInviteSubject({
        subject: null,
        surveyIds: [5],
        singleSurveyDisplayName: 'Flight Certification',
      }),
    ).toBe('Interview Invitation: Flight Certification');
  });

  test('several surveys get the generic subject', () => {
    // :197-198
    expect(
      computeRecruitmentInviteSubject({
        subject: null,
        surveyIds: [5, 6],
        singleSurveyDisplayName: 'Flight Certification',
      }),
    ).toBe('Interview Invitation');
  });
});

describe('planApplicantMailSend (_send_mail, :200-208)', () => {
  const now = new Date('2026-03-01T10:00:00Z');

  test('an applicant mail is posted and sent when not scheduled', () => {
    // :202-207: post the sanitized body, then mail.send() when no scheduled
    // date or one in the past.
    expect(planApplicantMailSend({ applicantId: 1, scheduledDate: null, now })).toEqual({
      postToApplicant: true,
      sendNow: true,
    });
  });

  test('a past scheduled date sends now', () => {
    expect(
      planApplicantMailSend({
        applicantId: 1,
        scheduledDate: new Date('2026-02-28T10:00:00Z'),
        now,
      }),
    ).toEqual({ postToApplicant: true, sendNow: true });
  });

  test('a future scheduled date only posts', () => {
    expect(
      planApplicantMailSend({
        applicantId: 1,
        scheduledDate: new Date('2026-03-02T10:00:00Z'),
        now,
      }),
    ).toEqual({ postToApplicant: true, sendNow: false });
  });

  test('the exact scheduled time is not in the past', () => {
    // :205: scheduled_date < fields.Datetime.now() is strict.
    expect(planApplicantMailSend({ applicantId: 1, scheduledDate: now, now }).sendNow).toBe(false);
  });

  test('no applicant posts and sends nothing', () => {
    expect(planApplicantMailSend({ applicantId: null, scheduledDate: null, now })).toEqual({
      postToApplicant: false,
      sendNow: false,
    });
  });
});
