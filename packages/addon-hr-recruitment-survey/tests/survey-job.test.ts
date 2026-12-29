import { describe, expect, test } from 'bun:test';

import {
  computeInterviewSurveyTitle,
  computeJobCounts,
  planCompletedAnswersAction,
  planNewSurveyAction,
  planOpenJobsAction,
  shouldUseRecruitmentFormView,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_survey/models/hr_job.py and
// models/survey_survey.py. The addon ships no unit test for these methods;
// cases derive from the source.

describe('action_new_survey (hr_job.py:18-32)', () => {
  test('the survey title is prefixed with Interview Form', () => {
    // :20: _("Interview Form: %s", self.name)
    expect(computeInterviewSurveyTitle('Sheep Burner')).toBe('Interview Form: Sheep Burner');
  });

  test('the action opens the created survey form', () => {
    // :25-32
    expect(planNewSurveyAction(12)).toEqual({
      name: 'Survey',
      view_mode: 'form,list',
      res_model: 'survey.survey',
      type: 'ir.actions.act_window',
      res_id: 12,
    });
  });
});

describe('computeJobCounts (_compute_job_count, survey_survey.py:21-32)', () => {
  test('counts the jobs of each survey in the current companies', () => {
    // :22-27: domain survey_id in self.ids and (company_id = False or in
    // env.companies); :28-31 sets the count per survey, 0 by default.
    expect(
      computeJobCounts({
        surveyIds: [10, 20],
        jobs: [
          { surveyId: 10, companyId: null },
          { surveyId: 10, companyId: 7 },
          { surveyId: 10, companyId: 9 },
          { surveyId: 20, companyId: 9 },
          { surveyId: null, companyId: 7 },
        ],
        companyIds: [7],
      }),
    ).toEqual([
      { surveyId: 10, count: 2 },
      { surveyId: 20, count: 0 },
    ]);
  });

  test('a survey without jobs counts zero', () => {
    expect(computeJobCounts({ surveyIds: [1, 2], jobs: [], companyIds: [] })).toEqual([
      { surveyId: 1, count: 0 },
      { surveyId: 2, count: 0 },
    ]);
  });
});

describe('shouldUseRecruitmentFormView (get_formview_id, survey_survey.py:34-40)', () => {
  test('a recruitment survey opens the addon form for non survey users', () => {
    // :35-39: recruitment type, no group_survey_user, view found.
    expect(
      shouldUseRecruitmentFormView({
        surveyType: 'recruitment',
        accessUserHasSurveyUserGroup: false,
        recruitmentFormViewExists: true,
      }),
    ).toBe(true);
  });

  test('survey users, other types and a missing view keep the super view', () => {
    // :36-40: super().get_formview_id otherwise.
    expect(
      shouldUseRecruitmentFormView({
        surveyType: 'recruitment',
        accessUserHasSurveyUserGroup: true,
        recruitmentFormViewExists: true,
      }),
    ).toBe(false);
    expect(
      shouldUseRecruitmentFormView({
        surveyType: 'custom',
        accessUserHasSurveyUserGroup: false,
        recruitmentFormViewExists: true,
      }),
    ).toBe(false);
    expect(
      shouldUseRecruitmentFormView({
        surveyType: 'recruitment',
        accessUserHasSurveyUserGroup: false,
        recruitmentFormViewExists: false,
      }),
    ).toBe(false);
  });
});

describe('planCompletedAnswersAction (action_survey_user_input_completed, survey_survey.py:42-48)', () => {
  test('a recruitment survey narrows the answers domain', () => {
    // :44-47: action.update(domain=[('survey_id.survey_type', '=', 'recruitment')])
    expect(planCompletedAnswersAction({ type: 'ir.actions.act_window' }, 'recruitment')).toEqual({
      type: 'ir.actions.act_window',
      domain: [['survey_id.survey_type', '=', 'recruitment']],
    });
  });

  test('another survey type keeps the super action', () => {
    // :43: action = super().action_survey_user_input_completed()
    const action = { name: 'Answers', domain: [['state', '=', 'done'] as const] };
    expect(planCompletedAnswersAction(action, 'custom')).toEqual(action);
  });
});

describe('planOpenJobsAction (action_open_jobs, survey_survey.py:50-70)', () => {
  test('more than one job opens the list of the current company jobs', () => {
    // :52-54: filtered on no company or in env.companies; :55-62 list action.
    expect(
      planOpenJobsAction({
        jobs: [
          { id: 1, companyId: null },
          { id: 2, companyId: 7 },
          { id: 3, companyId: 9 },
        ],
        companyIds: [7],
        jobCount: 2,
      }),
    ).toEqual({
      name: 'Related Jobs',
      type: 'ir.actions.act_window',
      res_model: 'hr.job',
      view_mode: 'list,kanban,form',
      domain: [['id', 'in', [1, 2]]],
    });
  });

  test('one job opens its form', () => {
    // :63-69: form action with res_id = jobs.id.
    expect(
      planOpenJobsAction({
        jobs: [{ id: 4, companyId: 7 }],
        companyIds: [7],
        jobCount: 1,
      }),
    ).toEqual({
      name: 'Job',
      type: 'ir.actions.act_window',
      res_model: 'hr.job',
      view_mode: 'form',
      res_id: 4,
    });
  });

  test('no job left in the companies gives a false res_id', () => {
    // :52-54 filters every job out, :69 reads jobs.id as False.
    expect(
      planOpenJobsAction({
        jobs: [{ id: 5, companyId: 9 }],
        companyIds: [7],
        jobCount: 1,
      }),
    ).toEqual({
      name: 'Job',
      type: 'ir.actions.act_window',
      res_model: 'hr.job',
      view_mode: 'form',
      res_id: null,
    });
  });
});
