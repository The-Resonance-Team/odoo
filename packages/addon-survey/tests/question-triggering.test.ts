import { describe, expect, test } from 'bun:test';

import {
  computeAllowedTriggeringQuestionIds,
  computeIsScoredQuestion,
  computeTriggeringQuestionIds,
  onchangeValidationParameters,
  planTimeLimitUpdates,
  questionIndex,
  updateTimeLimitFromSurvey,
  type TimeLimitQuestionValues,
} from '../index';
describe('computeAllowedTriggeringQuestionIds (_compute_allowed_triggering_question_ids, :340-377)', () => {
  // test_survey.py:19-56 (test_allowed_triggering_question_ids): a survey with
  // three choice questions; q2 may only be triggered by q1, a new question by
  // all of them.
  const possibleTriggerQuestions = [
    { id: 101, surveyId: 1, sequence: 10 },
    { id: 102, surveyId: 1, sequence: 20 },
    { id: 103, surveyId: 1, sequence: 30 },
  ];

  test('an existing question only allows earlier questions', () => {
    expect(
      computeAllowedTriggeringQuestionIds({
        questionId: 102,
        surveyId: 1,
        sequence: 20,
        possibleTriggerQuestions,
        triggeringQuestionIds: [],
      }),
    ).toEqual({ allowedTriggeringQuestionIds: [101], isPlacedBeforeTrigger: false });
  });

  test('a new question allows every question of its survey', () => {
    expect(
      computeAllowedTriggeringQuestionIds({
        questionId: null,
        surveyId: 1,
        sequence: 0,
        possibleTriggerQuestions,
        triggeringQuestionIds: [],
      }),
    ).toEqual({
      allowedTriggeringQuestionIds: [101, 102, 103],
      isPlacedBeforeTrigger: false,
    });
  });

  test('a trigger that is not allowed marks the question misplaced', () => {
    expect(
      computeAllowedTriggeringQuestionIds({
        questionId: 102,
        surveyId: 1,
        sequence: 20,
        possibleTriggerQuestions,
        triggeringQuestionIds: [103],
      }),
    ).toEqual({ allowedTriggeringQuestionIds: [101], isPlacedBeforeTrigger: true });
  });

  test('other surveys are never allowed', () => {
    expect(
      computeAllowedTriggeringQuestionIds({
        questionId: 102,
        surveyId: 2,
        sequence: 20,
        possibleTriggerQuestions,
        triggeringQuestionIds: [],
      }),
    ).toEqual({ allowedTriggeringQuestionIds: [], isPlacedBeforeTrigger: false });
  });
});

describe('computeTriggeringQuestionIds (_compute_triggering_question_ids, :380-382)', () => {
  test('answers map to their questions, deduplicated', () => {
    expect(
      computeTriggeringQuestionIds([
        { questionId: 1 },
        { questionId: 2 },
        { questionId: 1 },
        { questionId: null },
      ]),
    ).toEqual([1, 2]);
  });
});

describe('computeIsScoredQuestion (_compute_is_scored_question, :385-406)', () => {
  const base = {
    isScoredQuestion: false,
    scoringType: 'scoring_with_answers' as const,
    questionType: 'text_box' as const,
    answerDate: null,
    answerDatetime: null,
    answerNumericalBox: null,
    suggestedAnswerIsCorrect: [] as boolean[],
  };

  test('an inconsistent null is false and unscored surveys never score', () => {
    expect(computeIsScoredQuestion({ ...base, isScoredQuestion: null })).toBe(false);
    expect(computeIsScoredQuestion({ ...base, scoringType: 'no_scoring' })).toBe(false);
  });

  test('date, datetime and numerical need a correct answer', () => {
    expect(
      computeIsScoredQuestion({ ...base, questionType: 'date', answerDate: '2023-10-16' }),
    ).toBe(true);
    expect(computeIsScoredQuestion({ ...base, questionType: 'date' })).toBe(false);
    expect(
      computeIsScoredQuestion({
        ...base,
        questionType: 'datetime',
        answerDatetime: '2023-11-17 08:00:00',
      }),
    ).toBe(true);
    expect(
      computeIsScoredQuestion({ ...base, questionType: 'numerical_box', answerNumericalBox: 5 }),
    ).toBe(true);
    expect(
      computeIsScoredQuestion({ ...base, questionType: 'numerical_box', answerNumericalBox: 0 }),
    ).toBe(false);
  });

  test('choice questions score when any suggested answer is correct', () => {
    expect(
      computeIsScoredQuestion({
        ...base,
        questionType: 'simple_choice',
        suggestedAnswerIsCorrect: [false, true],
      }),
    ).toBe(true);
    expect(
      computeIsScoredQuestion({
        ...base,
        questionType: 'multiple_choice',
        suggestedAnswerIsCorrect: [false, false],
      }),
    ).toBe(false);
  });
});

describe('onchangeValidationParameters (_onchange_validation_parameters, :409-424)', () => {
  test('every parameter is reset', () => {
    expect(onchangeValidationParameters()).toEqual({
      validationEmail: false,
      validationLengthMin: 0,
      validationLengthMax: 0,
      validationMinDate: null,
      validationMaxDate: null,
      validationMinDatetime: null,
      validationMaxDatetime: null,
      validationMinFloatValue: 0,
      validationMaxFloatValue: 0,
    });
  });
});

describe('questionIndex (_index, :590-600)', () => {
  test('the position in the survey list', () => {
    expect(questionIndex(2, [1, 2, 3])).toBe(1);
    expect(questionIndex(9, [1, 2, 3])).toBe(-1);
  });
});

describe('updateTimeLimitFromSurvey (_update_time_limit_from_survey, :602-630)', () => {
  // test_survey.py:897-951 (test_survey_session_speed_reward_config_propagation)
  test('the propagation sequence of the Odoo test', () => {
    let questions: TimeLimitQuestionValues[] = [
      {
        isTimeCustomized: true,
        isTimeLimited: true,
        timeLimit: 30,
        surveySpeedRating: false,
        surveySpeedRatingTimeLimit: null,
      },
      {
        isTimeCustomized: true,
        isTimeLimited: true,
        timeLimit: 40,
        surveySpeedRating: false,
        surveySpeedRatingTimeLimit: null,
      },
      {
        isTimeCustomized: false,
        isTimeLimited: false,
        timeLimit: 11,
        surveySpeedRating: false,
        surveySpeedRatingTimeLimit: null,
      },
    ];
    const apply = (
      change: { isTimeLimited?: boolean | null; timeLimit?: number | null },
      surveySpeedRating: boolean,
      surveySpeedRatingTimeLimit: number | null,
    ): void => {
      questions = questions.map((question) => ({
        ...question,
        ...updateTimeLimitFromSurvey(
          { ...question, surveySpeedRating, surveySpeedRatingTimeLimit },
          change,
        ),
      }));
    };

    apply({ isTimeLimited: true, timeLimit: 30 }, true, 30);
    expect(questions.map((question) => question.isTimeLimited)).toEqual([true, true, true]);
    expect(questions.map((question) => question.timeLimit)).toEqual([30, 40, 30]);
    expect(questions.map((question) => question.isTimeCustomized)).toEqual([false, true, false]);

    apply({ isTimeLimited: true, timeLimit: 40 }, true, 40);
    expect(questions.map((question) => question.timeLimit)).toEqual([40, 40, 40]);
    expect(questions.map((question) => question.isTimeCustomized)).toEqual([false, false, false]);

    questions = questions.map((question, index) =>
      index < 2 ? { ...question, isTimeLimited: false, isTimeCustomized: true } : question,
    );
    apply({ isTimeLimited: true, timeLimit: 20 }, true, 40);
    expect(questions.map((question) => question.isTimeLimited)).toEqual([false, false, true]);
    expect(questions.map((question) => question.isTimeCustomized)).toEqual([true, true, false]);
    expect(questions[2].timeLimit).toBe(20);

    apply({ isTimeLimited: false, timeLimit: 40 }, false, 40);
    expect(questions.map((question) => question.isTimeLimited)).toEqual([false, false, false]);
    expect(questions.map((question) => question.isTimeCustomized)).toEqual([false, false, false]);
  });

  test('planTimeLimitUpdates maps the survey onchange over every question', () => {
    // _onchange_session_speed_rating (survey_survey.py:429-433).
    const plan = planTimeLimitUpdates(
      [
        {
          isTimeCustomized: false,
          isTimeLimited: false,
          timeLimit: 0,
          surveySpeedRating: true,
          surveySpeedRatingTimeLimit: 30,
        },
        {
          isTimeCustomized: true,
          isTimeLimited: true,
          timeLimit: 45,
          surveySpeedRating: true,
          surveySpeedRatingTimeLimit: 30,
        },
      ],
      { isTimeLimited: true, timeLimit: 30 },
    );
    expect(plan).toEqual([
      { isTimeLimited: true, timeLimit: 30, isTimeCustomized: false },
      { isTimeLimited: true, timeLimit: 45, isTimeCustomized: true },
    ]);
  });
});
