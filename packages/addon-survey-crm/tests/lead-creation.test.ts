// Odoo 20 source: odoo-old/addons/survey_crm/models/survey_user_input.py:11-46
// and survey_survey.py:30-36 (pinned 67611077d3ee). The Odoo test creates a
// lead from generating answers (test_survey_crm.py:102-103); the DML itself is
// not ported.
import { describe, expect, test } from 'bun:test';

import {
  filterUserInputsGeneratingLeads,
  filterUserInputsSinceSessionStart,
  groupUserInputsBySurvey,
  hasGeneratingSuggestedAnswer,
  planLeadCreation,
  shouldCreateLeadsOnDone,
  type SurveyLeadContext,
} from '../index';

import { input, line, survey, suggestionLine } from './fixtures';

const generating = suggestionLine('Assembly', { suggestedAnswerGenerateLead: true });
const notGenerating = suggestionLine('Java', { suggestedAnswerGenerateLead: false });

const context = (overrides: Partial<SurveyLeadContext> = {}): SurveyLeadContext => ({
  surveyId: 1,
  surveyModel: 'survey.survey',
  teamId: 5,
  surveyUserId: 9,
  surveyUserTeamIds: [5],
  teamUserId: 7,
  surveySourceId: 2,
  ...overrides,
});

describe('shouldCreateLeadsOnDone (survey_user_input.py:11-28)', () => {
  test('a survey, live session or custom survey creates leads on submission', () => {
    expect(shouldCreateLeadsOnDone('survey')).toBe(true);
    expect(shouldCreateLeadsOnDone('live_session')).toBe(true);
    expect(shouldCreateLeadsOnDone('custom')).toBe(true);
  });

  test('an assessment or an unset survey type does not', () => {
    expect(shouldCreateLeadsOnDone('assessment')).toBe(false);
    expect(shouldCreateLeadsOnDone(null)).toBe(false);
  });
});

describe('filterUserInputsGeneratingLeads (survey_user_input.py:30-46)', () => {
  test('a generating suggested answer keeps the input', () => {
    expect(hasGeneratingSuggestedAnswer([notGenerating, generating])).toBe(true);
    expect(hasGeneratingSuggestedAnswer([notGenerating])).toBe(false);
  });

  test('only the inputs with a generating answer are kept', () => {
    const kept = input({ id: 1, lines: [generating] });
    const dropped = input({ id: 2, lines: [notGenerating] });

    expect(filterUserInputsGeneratingLeads([kept, dropped])).toEqual([kept]);
  });
});

describe('groupUserInputsBySurvey (survey_user_input.py:37-38)', () => {
  test('inputs are grouped by survey in first-appearance order', () => {
    const groups = groupUserInputsBySurvey([
      input({ id: 1, survey: survey({ id: 10 }) }),
      input({ id: 2, survey: survey({ id: 20 }) }),
      input({ id: 3, survey: survey({ id: 10 }) }),
    ]);

    expect(groups.map((group) => group.surveyId)).toEqual([10, 20]);
    expect(groups[0]?.userInputs.map((entry) => entry.id)).toEqual([1, 3]);
    expect(groups[1]?.userInputs.map((entry) => entry.id)).toEqual([2]);
  });
});

describe('filterUserInputsSinceSessionStart (survey_survey.py:30-36)', () => {
  test('only inputs created at or after the session start are kept', () => {
    const before = input({ id: 1, createDate: '2026-01-01 09:00:00' });
    const atStart = input({ id: 2, createDate: '2026-01-01 10:00:00' });
    const after = input({ id: 3, createDate: '2026-01-01 11:00:00' });

    expect(
      filterUserInputsSinceSessionStart([before, atStart, after], '2026-01-01 10:00:00').map(
        (entry) => entry.id,
      ),
    ).toEqual([2, 3]);
  });
});

describe('planLeadCreation (survey_user_input.py:30-46)', () => {
  test('a generating input plans one lead with the merged values', () => {
    expect(planLeadCreation([input({ id: 4, lines: [generating] })], [context()])).toEqual([
      {
        userInputId: 4,
        surveyId: 1,
        values: {
          contactName: '',
          description: '<div>Answers:</div><ul><li>Question — Assembly</li></ul>',
          name: 'New survey results',
          partnerId: null,
          emailFrom: null,
          sourceId: 2,
          utmReference: 'survey.survey,1',
          teamId: 5,
          type: 'opportunity',
          userId: 9,
        },
      },
    ]);
  });

  test('a non-generating input plans nothing', () => {
    expect(planLeadCreation([input({ lines: [notGenerating] })], [context()])).toEqual([]);
  });

  test('the plan keeps the input order within a survey', () => {
    const leads = planLeadCreation(
      [input({ id: 1, lines: [generating] }), input({ id: 2, lines: [generating] })],
      [context()],
    );

    expect(leads.map((lead) => lead.userInputId)).toEqual([1, 2]);
  });

  test('a nickname answer titles and names the lead', () => {
    const nickname = line({
      question: {
        id: 3,
        title: 'Your name',
        questionType: 'char_box',
        saveAsNickname: true,
        validationEmail: false,
      },
      answerType: 'char_box',
      valueCharBox: 'Martin Test',
    });
    const [lead] = planLeadCreation([input({ lines: [generating, nickname] })], [context()]);

    expect(lead?.values.name).toBe('Martin Test survey results');
    expect(lead?.values.contactName).toBe('Martin Test');
  });

  test('a missing survey context is a caller error', () => {
    expect(() => planLeadCreation([input({ lines: [generating] })], [])).toThrow(
      'No survey lead context for survey 1',
    );
  });
});
