// Odoo 20 source: odoo-old/addons/survey_crm/models/survey_question.py:12-16
// and survey_survey.py:15-28 (pinned 67611077d3ee). Odoo case:
// addons/survey_crm/tests/test_survey_crm.py:64-67 asserts the question flags.
import { describe, expect, test } from 'bun:test';

import {
  computeLeadCount,
  computeQuestionGenerateLead,
  computeSurveyGenerateLead,
  isLeadGeneratingQuestionType,
  isLeadGeneratingSurveyType,
  LEAD_GENERATING_QUESTION_TYPES,
  LEAD_GENERATING_SURVEY_TYPES,
  surveyUtmReference,
} from '../index';

describe('computeQuestionGenerateLead (survey_question.py:12-16)', () => {
  test('a choice question with one lead-generating answer generates a lead', () => {
    expect(
      computeQuestionGenerateLead({
        questionType: 'simple_choice',
        suggestedAnswersGenerateLead: [false, false, true],
      }),
    ).toBe(true);
  });

  test('a multiple choice question with a lead-generating answer generates a lead', () => {
    expect(
      computeQuestionGenerateLead({
        questionType: 'multiple_choice',
        suggestedAnswersGenerateLead: [true, false, true],
      }),
    ).toBe(true);
  });

  test('a matrix question can generate a lead', () => {
    expect(
      computeQuestionGenerateLead({
        questionType: 'matrix',
        suggestedAnswersGenerateLead: [true],
      }),
    ).toBe(true);
  });

  test('a char box question never generates a lead, even with a flagged answer', () => {
    // test_survey_crm.py:66-67: the email and name questions are false.
    expect(
      computeQuestionGenerateLead({
        questionType: 'char_box',
        suggestedAnswersGenerateLead: [true],
      }),
    ).toBe(false);
  });

  test('no lead-generating answer gives false', () => {
    expect(
      computeQuestionGenerateLead({
        questionType: 'simple_choice',
        suggestedAnswersGenerateLead: [false, false],
      }),
    ).toBe(false);
  });

  test('the lead-generating question types are the three choice kinds', () => {
    expect(LEAD_GENERATING_QUESTION_TYPES).toEqual(['simple_choice', 'multiple_choice', 'matrix']);
    expect(isLeadGeneratingQuestionType('matrix')).toBe(true);
    expect(isLeadGeneratingQuestionType('text_box')).toBe(false);
    expect(isLeadGeneratingQuestionType(null)).toBe(false);
  });
});

describe('computeSurveyGenerateLead (survey_survey.py:15-19)', () => {
  test('a survey with a lead-generating question generates a lead', () => {
    expect(
      computeSurveyGenerateLead({ surveyType: 'survey', questionsGenerateLead: [false, true] }),
    ).toBe(true);
  });

  test('live sessions and custom surveys can generate leads', () => {
    expect(
      computeSurveyGenerateLead({
        surveyType: 'live_session',
        questionsGenerateLead: [true],
      }),
    ).toBe(true);
    expect(computeSurveyGenerateLead({ surveyType: 'custom', questionsGenerateLead: [true] })).toBe(
      true,
    );
  });

  test('an assessment never generates a lead', () => {
    expect(
      computeSurveyGenerateLead({
        surveyType: 'assessment',
        questionsGenerateLead: [true],
      }),
    ).toBe(false);
  });

  test('a survey without a lead-generating question gives false', () => {
    expect(computeSurveyGenerateLead({ surveyType: 'survey', questionsGenerateLead: [] })).toBe(
      false,
    );
  });

  test('the lead-generating survey types are survey, live session and custom', () => {
    expect(LEAD_GENERATING_SURVEY_TYPES).toEqual(['survey', 'live_session', 'custom']);
    expect(isLeadGeneratingSurveyType('custom')).toBe(true);
    expect(isLeadGeneratingSurveyType('assessment')).toBe(false);
    expect(isLeadGeneratingSurveyType(null)).toBe(false);
  });
});

describe('computeLeadCount (survey_survey.py:21-28)', () => {
  test('a survey counts the leads that reference it', () => {
    expect(
      computeLeadCount(
        [{ utmReference: 'survey.survey,1', count: 3 }],
        [{ model: 'survey.survey', id: 1 }],
      ),
    ).toEqual([3]);
  });

  test('a survey without leads counts zero', () => {
    expect(
      computeLeadCount(
        [{ utmReference: 'survey.survey,1', count: 3 }],
        [{ model: 'survey.survey', id: 2 }],
      ),
    ).toEqual([0]);
  });

  test('counts follow the survey order and a duplicate reference keeps the last row', () => {
    expect(
      computeLeadCount(
        [
          { utmReference: 'survey.survey,2', count: 1 },
          { utmReference: 'survey.survey,1', count: 4 },
          { utmReference: 'survey.survey,1', count: 5 },
        ],
        [
          { model: 'survey.survey', id: 1 },
          { model: 'survey.survey', id: 2 },
        ],
      ),
    ).toEqual([5, 1]);
  });

  test('the reference is the Odoo polymorphic "model,id" string', () => {
    expect(surveyUtmReference({ model: 'survey.survey', id: 7 })).toBe('survey.survey,7');
  });
});
