import { describe, expect, test } from 'bun:test';

import {
  buildSendSurveyContext,
  checkApplicantName,
  planExpiredSurveyAnswers,
  planSendSurveyAction,
  selectPrintSurveyAnswer,
  shouldExpireApplicantAnswers,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_survey/models/hr_applicant.py.
// Odoo tests: tests/test_recruitment_survey_link_expiration.py
// (test_expire_only_surveys_of_the_applicant) and tests/test_recruitment_survey.py
// (test_print_survey) assert these decisions through the ORM.

describe('planExpiredSurveyAnswers (_expire_survey_user_inputs, :16-20)', () => {
  const now = new Date('2026-03-01T10:00:00Z');

  test('only the open answers of the given applicants expire', () => {
    // :17-20: applicant_id in self.ids, state in ('new', 'in_progress'),
    // then write deadline=datetime.now().
    expect(
      planExpiredSurveyAnswers({
        applicantIds: [1],
        answers: [
          { id: 11, applicantId: 1, state: 'new' },
          { id: 12, applicantId: 1, state: 'done' },
          { id: 13, applicantId: 2, state: 'in_progress' },
          { id: 14, applicantId: 1, state: 'in_progress' },
          { id: 15, applicantId: null, state: 'new' },
        ],
        now,
      }),
    ).toEqual([
      { answerId: 11, deadline: now },
      { answerId: 14, deadline: now },
    ]);
  });

  test('a survey unrelated to the applicant is not expired', () => {
    // test_recruitment_survey_link_expiration.py:101-108: the other
    // application and the non recruitment survey keep no deadline.
    expect(
      planExpiredSurveyAnswers({
        applicantIds: [1],
        answers: [{ id: 21, applicantId: 2, state: 'new' }],
        now,
      }),
    ).toEqual([]);
  });

  test('no applicant expires nothing', () => {
    expect(
      planExpiredSurveyAnswers({
        applicantIds: [],
        answers: [{ id: 31, applicantId: 1, state: 'new' }],
        now,
      }),
    ).toEqual([]);
  });

  test('the deadline is a copy of now', () => {
    const input = new Date('2026-03-01T10:00:00Z');
    const plan = planExpiredSurveyAnswers({
      applicantIds: [1],
      answers: [{ id: 41, applicantId: 1, state: 'new' }],
      now: input,
    });
    input.setUTCFullYear(2030);
    expect(plan[0]?.deadline).toEqual(new Date('2026-03-01T10:00:00Z'));
  });
});

describe('shouldExpireApplicantAnswers (write :22-26, unlink :28-30, archive :32-35)', () => {
  test('a write to a hired stage expires', () => {
    // :24-25: if stage.hired_stage: self._expire_survey_user_inputs()
    expect(shouldExpireApplicantAnswers({ event: 'write', hiredStage: true })).toBe(true);
  });

  test('a write to another stage does not expire', () => {
    expect(shouldExpireApplicantAnswers({ event: 'write', hiredStage: false })).toBe(false);
    expect(shouldExpireApplicantAnswers({ event: 'write' })).toBe(false);
  });

  test('archive and unlink always expire', () => {
    // :29 and :33-34 call _expire_survey_user_inputs unconditionally.
    expect(shouldExpireApplicantAnswers({ event: 'archive' })).toBe(true);
    expect(shouldExpireApplicantAnswers({ event: 'unlink' })).toBe(true);
  });
});

describe('selectPrintSurveyAnswer (action_print_survey, :37-55)', () => {
  test('no answer prints the survey form', () => {
    // :43-45: no sorted interview -> survey_id.action_print_survey()
    expect(selectPrintSurveyAnswer({ responses: [], surveyId: 5 })).toBeNull();
  });

  test('the newest completed answer of the job survey is printed', () => {
    // :47-51: done answers sorted by create_date desc, the first one.
    const responses = [
      { id: 1, surveyId: 5, state: 'in_progress' as const, createDate: new Date('2026-01-01') },
      { id: 2, surveyId: 5, state: 'done' as const, createDate: new Date('2026-01-02') },
      { id: 3, surveyId: 5, state: 'done' as const, createDate: new Date('2026-01-03') },
      { id: 4, surveyId: 6, state: 'done' as const, createDate: new Date('2026-01-04') },
    ];
    expect(selectPrintSurveyAnswer({ responses, surveyId: 5 })).toEqual(responses[2]);
  });

  test('without a completed answer the newest answer is printed', () => {
    // :52-54: action_print_survey(answer=sorted_interviews[0])
    const responses = [
      { id: 1, surveyId: 5, state: 'new' as const, createDate: new Date('2026-01-01') },
      { id: 2, surveyId: 5, state: 'in_progress' as const, createDate: new Date('2026-01-02') },
    ];
    expect(selectPrintSurveyAnswer({ responses, surveyId: 5 })).toEqual(responses[1]);
  });

  test('answers to another survey are ignored', () => {
    const responses = [
      { id: 1, surveyId: 6, state: 'done' as const, createDate: new Date('2026-01-01') },
    ];
    expect(selectPrintSurveyAnswer({ responses, surveyId: 5 })).toBeNull();
  });

  test('equal dates keep the response order', () => {
    // Python sorted is stable, as is Array.prototype.sort.
    const responses = [
      { id: 1, surveyId: 5, state: 'new' as const, createDate: new Date('2026-01-01') },
      { id: 2, surveyId: 5, state: 'new' as const, createDate: new Date('2026-01-01') },
    ];
    expect(selectPrintSurveyAnswer({ responses, surveyId: 5 })).toEqual(responses[0]);
  });
});

describe('action_send_survey (:57-96)', () => {
  const now = new Date('2026-03-01T10:00:00Z');

  test('a missing applicant name is an error', () => {
    // :63-66: if not applicant.partner_name: raise UserError(...)
    expect(checkApplicantName(null)).toBe('Please provide an applicant name.');
    expect(checkApplicantName('')).toBe('Please provide an applicant name.');
    expect(checkApplicantName('Spyro')).toBeNull();
  });

  test('the wizard context carries the ids and defaults', () => {
    // :78-90
    expect(
      buildSendSurveyContext({
        applicantIds: [1, 2],
        surveyIds: [5],
        partnerIds: [8],
        mailTemplateId: 4,
        now,
      }),
    ).toEqual({
      default_applicant_ids: [1, 2],
      default_survey_id: false,
      default_survey_ids: [5],
      default_partner_ids: [8],
      default_use_template: true,
      default_template_id: 4,
      default_deadline: new Date('2026-03-16T10:00:00Z'),
      hide_mail_template_management_options: true,
      dialog_size: 'large',
    });
  });

  test('without a mail template the template id is false', () => {
    // :85-86: default_use_template=bool(template),
    // default_template_id=template and template.id or False
    const context = buildSendSurveyContext({
      applicantIds: [],
      surveyIds: [],
      partnerIds: [],
      mailTemplateId: null,
      now,
    });
    expect(context.default_use_template).toBe(false);
    expect(context.default_template_id).toBe(false);
  });

  test('the id lists are copies', () => {
    const applicantIds = [1];
    const context = buildSendSurveyContext({
      applicantIds,
      surveyIds: [],
      partnerIds: [],
      mailTemplateId: null,
      now,
    });
    applicantIds.push(2);
    expect(context.default_applicant_ids).toEqual([1]);
  });

  test('the action opens the invite wizard', () => {
    // :92-96
    expect(
      planSendSurveyAction({
        applicantIds: [1],
        surveyIds: [5],
        partnerIds: [8],
        mailTemplateId: null,
        now,
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      name: 'Send interviews',
      view_mode: 'form',
      res_model: 'hr.recruitment.survey.invite',
      target: 'new',
      context: buildSendSurveyContext({
        applicantIds: [1],
        surveyIds: [5],
        partnerIds: [8],
        mailTemplateId: null,
        now,
      }),
    });
  });
});
