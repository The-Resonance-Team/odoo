// Odoo 20 source: odoo-old/addons/survey_crm/models/survey_user_input.py:48-94
// (pinned 67611077d3ee). Odoo case: addons/survey_crm/tests/test_survey_crm.py
// :104 and :119-124 assert the title, partner, email and contact name.
import { describe, expect, test } from 'bun:test';

import {
  computeCommonSurveyLeadValues,
  computeUserInputLeadValues,
  type LeadDescriptionValues,
} from '../index';

const prepared = (overrides: Partial<LeadDescriptionValues> = {}): LeadDescriptionValues => ({
  description: '<div>Answers:</div><ul></ul>',
  userNickname: '',
  publicUserMail: '',
  ...overrides,
});

describe('computeCommonSurveyLeadValues (survey_user_input.py:48-66)', () => {
  test('the survey responsible is the salesperson when they belong to the team', () => {
    const values = computeCommonSurveyLeadValues({
      surveyModel: 'survey.survey',
      surveyId: 3,
      teamId: 5,
      surveyUserId: 9,
      surveyUserTeamIds: [5, 8],
      teamUserId: 7,
      surveySourceId: 2,
    });

    expect(values).toEqual({
      sourceId: 2,
      utmReference: 'survey.survey,3',
      teamId: 5,
      type: 'opportunity',
      userId: 9,
    });
  });

  test('the team leader is the salesperson when the responsible is not in the team', () => {
    expect(
      computeCommonSurveyLeadValues({
        surveyModel: 'survey.survey',
        surveyId: 3,
        teamId: 5,
        surveyUserId: 9,
        surveyUserTeamIds: [8],
        teamUserId: 7,
        surveySourceId: 2,
      }).userId,
    ).toBe(7);
  });

  test('without a team there is no salesperson and no team', () => {
    expect(
      computeCommonSurveyLeadValues({
        surveyModel: 'survey.survey',
        surveyId: 3,
        teamId: null,
        surveyUserId: 9,
        surveyUserTeamIds: [5],
        teamUserId: 7,
        surveySourceId: null,
      }),
    ).toEqual({
      sourceId: null,
      utmReference: 'survey.survey,3',
      teamId: null,
      type: 'opportunity',
      userId: null,
    });
  });

  test('a team without a leader and an unmatched responsible gives nobody', () => {
    expect(
      computeCommonSurveyLeadValues({
        surveyModel: 'survey.survey',
        surveyId: 3,
        teamId: 5,
        surveyUserId: null,
        surveyUserTeamIds: [],
        teamUserId: null,
        surveySourceId: null,
      }).userId,
    ).toBeNull();
  });
});

describe('computeUserInputLeadValues (survey_user_input.py:68-94)', () => {
  test('an active partner gives the partner id, name and title', () => {
    expect(
      computeUserInputLeadValues({
        partnerName: 'Alice',
        partnerEmail: 'alice@example.com',
        partnerId: 4,
        partnerActive: true,
        isSessionAnswer: false,
        prepared: prepared(),
      }),
    ).toEqual({
      contactName: 'Alice',
      description: '<div>Answers:</div><ul></ul>',
      name: 'Alice survey results',
      partnerId: 4,
      emailFrom: null,
    });
  });

  test('the partner email stands in for a missing name', () => {
    const values = computeUserInputLeadValues({
      partnerName: null,
      partnerEmail: 'alice@example.com',
      partnerId: 4,
      partnerActive: true,
      isSessionAnswer: false,
      prepared: prepared(),
    });

    expect(values.contactName).toBe('alice@example.com');
    expect(values.name).toBe('alice@example.com survey results');
  });

  test('a public user is titled by the nickname, then the mail', () => {
    // test_survey_crm.py:104: "Martin Test survey results".
    const values = computeUserInputLeadValues({
      partnerName: null,
      partnerEmail: null,
      partnerId: null,
      partnerActive: false,
      isSessionAnswer: false,
      prepared: prepared({ userNickname: 'Martin Test', publicUserMail: 'martin@example.com' }),
    });

    expect(values.name).toBe('Martin Test survey results');
    expect(values.contactName).toBe('Martin Test');
    expect(values.emailFrom).toBe('martin@example.com');
    expect(values.partnerId).toBeNull();
  });

  test('a public user with only a mail keeps an empty contact name', () => {
    // test_survey_crm.py:124: contact_name is '' without a nickname answer.
    const values = computeUserInputLeadValues({
      partnerName: null,
      partnerEmail: null,
      partnerId: null,
      partnerActive: false,
      isSessionAnswer: false,
      prepared: prepared({ publicUserMail: 'someone@example.com' }),
    });

    expect(values.name).toBe('someone@example.com survey results');
    expect(values.contactName).toBe('');
  });

  test('an anonymous public user is "New"', () => {
    expect(
      computeUserInputLeadValues({
        partnerName: null,
        partnerEmail: null,
        partnerId: null,
        partnerActive: false,
        isSessionAnswer: false,
        prepared: prepared(),
      }).name,
    ).toBe('New survey results');
  });

  test('a session answer is titled "live session results"', () => {
    expect(
      computeUserInputLeadValues({
        partnerName: null,
        partnerEmail: null,
        partnerId: null,
        partnerActive: false,
        isSessionAnswer: true,
        prepared: prepared({ userNickname: 'Martin Test' }),
      }).name,
    ).toBe('Martin Test live session results');
  });

  test('an inactive partner is linked by the public mail instead', () => {
    const values = computeUserInputLeadValues({
      partnerName: 'Public user',
      partnerEmail: null,
      partnerId: 6,
      partnerActive: false,
      isSessionAnswer: false,
      prepared: prepared({ publicUserMail: 'public@example.com' }),
    });

    expect(values.partnerId).toBeNull();
    expect(values.emailFrom).toBe('public@example.com');
  });
});
