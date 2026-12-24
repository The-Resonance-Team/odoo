// Pure ports of the hr.applicant survey behavior.
// Source: odoo-old/addons/hr_recruitment_survey/models/hr_applicant.py
// (pinned 67611077d3ee)
//   _expire_survey_user_inputs :16-20
//   write                     :22-26
//   _unlink_cancel_user_inputs :28-30
//   action_archive            :32-35
//   action_print_survey       :37-55
//   action_send_survey        :57-96 (context :78-90, action :92-96)
// The searches, creates, writes and action dispatch stay in the caller.

import type { AnswerState } from '@odoo/addon-survey';

/** The answer states _expire_survey_user_inputs closes (:17-20). */
export const EXPIRABLE_ANSWER_STATES: readonly AnswerState[] = ['new', 'in_progress'];

/** Days added to now for the invite wizard deadline (:86). */
export const APPLICANT_SURVEY_DEADLINE_DAYS = 15;

export interface SurveyAnswer {
  readonly id: number;
  readonly applicantId: number | null;
  readonly state: AnswerState;
}

export interface ExpiredAnswer {
  readonly answerId: number;
  readonly deadline: Date;
}

/**
 * `_expire_survey_user_inputs` (:16-20): the still-open answers of these
 * applicants get the current time as deadline. Odoo searches
 * applicant_id in self.ids and state in ('new', 'in_progress'), then
 * sudo-writes the deadline; only the matching answers are planned here.
 */
export function planExpiredSurveyAnswers(input: {
  readonly applicantIds: readonly number[];
  readonly answers: readonly SurveyAnswer[];
  readonly now: Date;
}): ExpiredAnswer[] {
  const applicantIds = new Set(input.applicantIds);
  return input.answers
    .filter(
      (answer) =>
        answer.applicantId !== null &&
        applicantIds.has(answer.applicantId) &&
        EXPIRABLE_ANSWER_STATES.includes(answer.state),
    )
    .map((answer) => ({ answerId: answer.id, deadline: new Date(input.now.getTime()) }));
}

/** The applicant events that expire its answers. */
export type ApplicantChangeEvent = 'write' | 'archive' | 'unlink';

export interface ApplicantChangeValues {
  readonly event: ApplicantChangeEvent;
  /** hr.recruitment.stage.hired_stage of the written stage_id. */
  readonly hiredStage?: boolean;
}

/**
 * `write` (:22-26), `_unlink_cancel_user_inputs` (:28-30) and
 * `action_archive` (:32-35): a write expires when the new stage is a hired
 * stage, archive and unlink always expire.
 */
export function shouldExpireApplicantAnswers(values: ApplicantChangeValues): boolean {
  if (values.event === 'write') {
    return values.hiredStage === true;
  }
  return true;
}

export interface PrintSurveyResponse {
  readonly id: number;
  readonly surveyId: number;
  readonly state: AnswerState;
  readonly createDate: Date;
}

/**
 * `action_print_survey` (:37-55): among the applicant's answers to the job
 * survey, newest first, the first completed answer, else the newest answer;
 * null means no answer, so the survey form is printed instead.
 */
export function selectPrintSurveyAnswer(input: {
  readonly responses: readonly PrintSurveyResponse[];
  readonly surveyId: number;
}): PrintSurveyResponse | null {
  const sorted = input.responses
    .filter((response) => response.surveyId === input.surveyId)
    .sort((left, right) => right.createDate.getTime() - left.createDate.getTime());
  if (sorted.length === 0) {
    return null;
  }
  const answered = sorted.find((response) => response.state === 'done');
  return answered ?? sorted[0] ?? null;
}

/**
 * `action_send_survey` (:64-67): the inner name check, run only when the
 * applicant has no partner. Returns the UserError message, or null.
 */
export function checkApplicantName(partnerName: string | null | undefined): string | null {
  if (partnerName) {
    return null;
  }
  return 'Please provide an applicant name.';
}

export interface SendSurveyContextInput {
  readonly applicantIds: readonly number[];
  readonly surveyIds: readonly number[];
  readonly partnerIds: readonly number[];
  readonly mailTemplateId: number | null;
  readonly now: Date;
}

export interface SendSurveyContext {
  readonly default_applicant_ids: readonly number[];
  readonly default_survey_id: false;
  readonly default_survey_ids: readonly number[];
  readonly default_partner_ids: readonly number[];
  readonly default_use_template: boolean;
  readonly default_template_id: number | false;
  readonly default_deadline: Date;
  readonly hide_mail_template_management_options: true;
  readonly dialog_size: 'large';
}

/**
 * `action_send_survey` context (:78-90): the wizard defaults. The partner and
 * survey recordsets become their ids; the mail template recordset becomes its
 * id (null is Odoo's empty recordset); the ids lists are copies.
 */
export function buildSendSurveyContext(input: SendSurveyContextInput): SendSurveyContext {
  return {
    default_applicant_ids: [...input.applicantIds],
    default_survey_id: false,
    default_survey_ids: [...input.surveyIds],
    default_partner_ids: [...input.partnerIds],
    default_use_template: input.mailTemplateId !== null,
    default_template_id: input.mailTemplateId ?? false,
    default_deadline: new Date(
      input.now.getTime() + APPLICANT_SURVEY_DEADLINE_DAYS * 24 * 60 * 60 * 1000,
    ),
    hide_mail_template_management_options: true,
    dialog_size: 'large',
  };
}

export interface SendSurveyAction extends Readonly<Record<string, unknown>> {
  readonly type: 'ir.actions.act_window';
  readonly name: 'Send interviews';
  readonly view_mode: 'form';
  readonly res_model: 'hr.recruitment.survey.invite';
  readonly target: 'new';
  readonly context: SendSurveyContext;
}

/**
 * `action_send_survey` (:92-96): the invite wizard action. The action name is
 * translated by the caller; the English literal is kept here.
 */
export function planSendSurveyAction(input: SendSurveyContextInput): SendSurveyAction {
  return {
    type: 'ir.actions.act_window',
    name: 'Send interviews',
    view_mode: 'form',
    res_model: 'hr.recruitment.survey.invite',
    target: 'new',
    context: buildSendSurveyContext(input),
  };
}
