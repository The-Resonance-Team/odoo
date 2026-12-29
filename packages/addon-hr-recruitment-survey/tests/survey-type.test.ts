import { describe, expect, test } from 'bun:test';

import {
  computeRecruitmentAllowedSurveyTypes,
  RECRUITMENT_SURVEY_TYPE,
  RECRUITMENT_SURVEY_TYPE_ONDELETE,
  RECRUITMENT_SURVEY_TYPE_SELECTION,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment_survey/models/survey_survey.py
// survey_type field :9, _compute_allowed_survey_types :13-19.
// The addon ships no test for this compute.

describe('computeRecruitmentAllowedSurveyTypes (_compute_allowed_survey_types, :13-19)', () => {
  test('a survey user gets the base types plus recruitment', () => {
    // :14-16: super() gives the four base types for group_survey_user;
    // :17-19 appends 'recruitment' for a survey user.
    expect(
      computeRecruitmentAllowedSurveyTypes({
        isSurveyUser: true,
        hasRecruitmentInterviewerGroup: false,
      }),
    ).toEqual(['survey', 'live_session', 'assessment', 'custom', 'recruitment']);
  });

  test('a recruitment interviewer without survey rights still gets recruitment', () => {
    // :14-16: no survey group gives no base types; :17-19 adds recruitment.
    expect(
      computeRecruitmentAllowedSurveyTypes({
        isSurveyUser: false,
        hasRecruitmentInterviewerGroup: true,
      }),
    ).toEqual(['recruitment']);
  });

  test('neither group gives no types', () => {
    expect(
      computeRecruitmentAllowedSurveyTypes({
        isSurveyUser: false,
        hasRecruitmentInterviewerGroup: false,
      }),
    ).toEqual([]);
  });
});

describe('the survey_type field additions (:9)', () => {
  test('recruitment is added to the selection with set default on delete', () => {
    expect(RECRUITMENT_SURVEY_TYPE).toBe('recruitment');
    expect(RECRUITMENT_SURVEY_TYPE_SELECTION).toEqual({ recruitment: 'Recruitment' });
    expect(RECRUITMENT_SURVEY_TYPE_ONDELETE).toEqual({ recruitment: 'set default' });
  });
});
