// Pure ports of the hr.job and survey.survey job-related methods.
// Source: odoo-old/addons/hr_recruitment_survey/models/hr_job.py and
// models/survey_survey.py (pinned 67611077d3ee)
//   hr_job.action_test_survey                  :13-16
//   hr_job.action_new_survey                  :18-32
//   survey_survey._compute_job_count         :21-32
//   survey_survey.get_formview_id           :34-40
//   survey_survey.action_survey_user_input_completed :42-48
//   survey_survey.action_open_jobs           :50-70
// The env lookups, creates, writes and action dispatch stay in the caller.

import { RECRUITMENT_SURVEY_TYPE } from './survey-type';

/** The prefix action_new_survey gives the created survey (:20). */
export const INTERVIEW_FORM_TITLE_PREFIX = 'Interview Form';

/** `action_new_survey` (:20): `_("Interview Form: %s", self.name)`. */
export function computeInterviewSurveyTitle(jobName: string): string {
  return `${INTERVIEW_FORM_TITLE_PREFIX}: ${jobName}`;
}

export interface NewSurveyAction extends Readonly<Record<string, unknown>> {
  readonly name: 'Survey';
  readonly view_mode: 'form,list';
  readonly res_model: 'survey.survey';
  readonly type: 'ir.actions.act_window';
  readonly res_id: number;
}

/** `action_new_survey` (:25-32): the survey action opened after the create. */
export function planNewSurveyAction(surveyId: number): NewSurveyAction {
  return {
    name: 'Survey',
    view_mode: 'form,list',
    res_model: 'survey.survey',
    type: 'ir.actions.act_window',
    res_id: surveyId,
  };
}

export interface JobCompanyRow {
  readonly surveyId: number | null;
  readonly companyId: number | null;
}

export interface JobCountRow {
  readonly surveyId: number;
  readonly count: number;
}

/**
 * `_compute_job_count` (:21-32): the jobs of each survey, counting only jobs
 * without a company or in the current companies; a survey without jobs counts
 * 0. Odoo's read_group order is unspecified, this keeps the survey ids order.
 */
export function computeJobCounts(input: {
  readonly surveyIds: readonly number[];
  readonly jobs: readonly JobCompanyRow[];
  readonly companyIds: readonly number[];
}): JobCountRow[] {
  const companies = new Set(input.companyIds);
  const counts = new Map<number, number>();
  for (const surveyId of input.surveyIds) {
    counts.set(surveyId, 0);
  }
  for (const job of input.jobs) {
    if (job.surveyId === null || !counts.has(job.surveyId)) {
      continue;
    }
    if (job.companyId !== null && !companies.has(job.companyId)) {
      continue;
    }
    counts.set(job.surveyId, (counts.get(job.surveyId) ?? 0) + 1);
  }
  return input.surveyIds.map((surveyId) => ({ surveyId, count: counts.get(surveyId) ?? 0 }));
}

/** The view get_formview_id looks up for recruitment surveys (:38). */
export const RECRUITMENT_SURVEY_FORM_VIEW_XMLID = 'hr_recruitment_survey.survey_survey_view_form';

export interface RecruitmentFormViewValues {
  readonly surveyType: string;
  /** The access user (or the current user) has survey.group_survey_user. */
  readonly accessUserHasSurveyUserGroup: boolean;
  /** env.ref(RECRUITMENT_SURVEY_FORM_VIEW_XMLID) found a view. */
  readonly recruitmentFormViewExists: boolean;
}

/**
 * `get_formview_id` (:34-40): a recruitment survey opens the addon's form view
 * for users outside the survey group, when that view exists; otherwise the
 * super view is used.
 */
export function shouldUseRecruitmentFormView(values: RecruitmentFormViewValues): boolean {
  return (
    values.surveyType === RECRUITMENT_SURVEY_TYPE &&
    !values.accessUserHasSurveyUserGroup &&
    values.recruitmentFormViewExists
  );
}

export type DomainLeaf = readonly [string, string, unknown];
export type ActionDomain = readonly DomainLeaf[];

/**
 * `action_survey_user_input_completed` (:42-48): recruitment surveys narrow
 * the answers list to recruitment surveys. Other types keep the super action.
 */
export function planCompletedAnswersAction<A extends Readonly<Record<string, unknown>>>(
  action: A,
  surveyType: string,
): A & { readonly domain?: ActionDomain } {
  if (surveyType !== RECRUITMENT_SURVEY_TYPE) {
    return { ...action };
  }
  return {
    ...action,
    domain: [['survey_id.survey_type', '=', RECRUITMENT_SURVEY_TYPE]],
  };
}

export interface CompanyJob {
  readonly id: number;
  readonly companyId: number | null;
}

export interface RelatedJobsAction extends Readonly<Record<string, unknown>> {
  readonly name: 'Related Jobs';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'hr.job';
  readonly view_mode: 'list,kanban,form';
  readonly domain: ActionDomain;
}

export interface SingleJobAction extends Readonly<Record<string, unknown>> {
  readonly name: 'Job';
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'hr.job';
  readonly view_mode: 'form';
  readonly res_id: number | null;
}

export type OpenJobsAction = RelatedJobsAction | SingleJobAction;

/**
 * `action_open_jobs` (:50-70): the survey's jobs in the current companies; a
 * list action when the survey has more than one job, otherwise the form of the
 * (first) job, with res_id false when none is left. jobCount is the stored
 * compute, as Odoo reads it.
 */
export function planOpenJobsAction(input: {
  readonly jobs: readonly CompanyJob[];
  readonly companyIds: readonly number[];
  readonly jobCount: number;
}): OpenJobsAction {
  const companies = new Set(input.companyIds);
  const jobs = input.jobs.filter((job) => job.companyId === null || companies.has(job.companyId));
  if (input.jobCount > 1) {
    return {
      name: 'Related Jobs',
      type: 'ir.actions.act_window',
      res_model: 'hr.job',
      view_mode: 'list,kanban,form',
      domain: [['id', 'in', jobs.map((job) => job.id)]],
    };
  }
  return {
    name: 'Job',
    type: 'ir.actions.act_window',
    res_model: 'hr.job',
    view_mode: 'form',
    res_id: jobs[0]?.id ?? null,
  };
}
