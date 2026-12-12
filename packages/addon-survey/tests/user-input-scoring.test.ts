import { describe, expect, test } from 'bun:test';

import type { AttemptRow, ScoringQuestion } from '../index';
import { computeScoringSuccess, computeUserInputScoringValues, planAttemptsInfo } from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_scoring_values  :67-87
//   _compute_scoring_success :89-92
//   _compute_attempts_info   :125-167
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_partial_scores_simple_choice :312-350
//   test_answer_attempts_count       :58-90

const question = (values: Partial<ScoringQuestion>): ScoringQuestion => ({
  questionType: 'numerical_box',
  isScoredQuestion: false,
  answerScore: 0,
  suggestedAnswerScores: [],
  ...values,
});

describe('computeScoringValues (_compute_scoring_values, :67-87)', () => {
  test('a single choice scores its best positive answer (test_partial_scores_simple_choice)', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [
          question({
            questionType: 'simple_choice',
            suggestedAnswerScores: [1, 4, -4],
          }),
        ],
        lineAnswerScores: [4],
      }),
    ).toEqual({ scoringPercentage: 100, scoringTotal: 4 });
  });

  test('a multi choice sums every positive answer', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [
          question({ questionType: 'multiple_choice', suggestedAnswerScores: [3, -2, 5] }),
        ],
        lineAnswerScores: [3, 5],
      }),
    ).toEqual({ scoringPercentage: 100, scoringTotal: 8 });
  });

  test('a scored question contributes its answer score', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [question({ isScoredQuestion: true, answerScore: 2 })],
        lineAnswerScores: [1],
      }),
    ).toEqual({ scoringPercentage: 50, scoringTotal: 1 });
  });

  test('no obtainable score gives zero', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [
          question({ questionType: 'simple_choice', suggestedAnswerScores: [-4] }),
        ],
        lineAnswerScores: [-4],
      }),
    ).toEqual({ scoringPercentage: 0, scoringTotal: 0 });
  });

  test('a negative percentage is stored as zero, the total is kept', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [
          question({ questionType: 'simple_choice', suggestedAnswerScores: [4] }),
        ],
        lineAnswerScores: [-2],
      }),
    ).toEqual({ scoringPercentage: 0, scoringTotal: -2 });
  });

  test('the percentage is rounded to two digits like Python', () => {
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [question({ isScoredQuestion: true, answerScore: 3 })],
        lineAnswerScores: [1],
      }).scoringPercentage,
    ).toBe(33.33);
  });

  test('an exact tie rounds half to even like Python', () => {
    // 1 / 800 * 100 = 0.125 exactly: Python round(0.125, 2) is 0.12.
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [question({ isScoredQuestion: true, answerScore: 800 })],
        lineAnswerScores: [1],
      }).scoringPercentage,
    ).toBe(0.12);
    // 3 / 800 * 100 = 0.375 exactly: Python round(0.375, 2) is 0.38.
    expect(
      computeUserInputScoringValues({
        predefinedQuestions: [question({ isScoredQuestion: true, answerScore: 800 })],
        lineAnswerScores: [3],
      }).scoringPercentage,
    ).toBe(0.38);
  });
});

describe('computeScoringSuccess (_compute_scoring_success, :89-92)', () => {
  test('the required score is inclusive', () => {
    expect(computeScoringSuccess({ scoringPercentage: 80, scoringSuccessMin: 80 })).toBe(true);
    expect(computeScoringSuccess({ scoringPercentage: 79.99, scoringSuccessMin: 80 })).toBe(false);
  });
});

const attempt = (id: number, values: Partial<AttemptRow> = {}): AttemptRow => ({
  id,
  surveyId: 1,
  state: 'done',
  testEntry: false,
  partnerId: 10,
  email: null,
  inviteToken: null,
  isAttemptsLimited: true,
  ...values,
});

describe('planAttemptsInfo (_compute_attempts_info, :125-167)', () => {
  test('four attempts of one partner count four, numbered by id (test_answer_attempts_count)', () => {
    const rows = [attempt(1), attempt(2), attempt(3), attempt(4)];
    expect(planAttemptsInfo(rows, [1, 2, 3, 4])).toEqual([
      { id: 1, attemptsCount: 4, attemptsNumber: 1 },
      { id: 2, attemptsCount: 4, attemptsNumber: 2 },
      { id: 3, attemptsCount: 4, attemptsNumber: 3 },
      { id: 4, attemptsCount: 4, attemptsNumber: 4 },
    ]);
  });

  test('a target outside the filter keeps one and one', () => {
    const rows = [
      attempt(1, { state: 'new' }),
      attempt(2, { testEntry: true }),
      attempt(3, { isAttemptsLimited: false }),
    ];
    expect(planAttemptsInfo(rows, [1, 2, 3])).toEqual([
      { id: 1, attemptsCount: 1, attemptsNumber: 1 },
      { id: 2, attemptsCount: 1, attemptsNumber: 1 },
      { id: 3, attemptsCount: 1, attemptsNumber: 1 },
    ]);
  });

  test('test entries are not counted', () => {
    const rows = [attempt(1), attempt(2, { testEntry: true })];
    expect(planAttemptsInfo(rows, [1])).toEqual([{ id: 1, attemptsCount: 1, attemptsNumber: 1 }]);
  });

  test('a set invite token restricts the count to the same token', () => {
    const rows = [attempt(1, { inviteToken: 'a' }), attempt(2, { inviteToken: 'b' })];
    expect(planAttemptsInfo(rows, [1, 2])).toEqual([
      { id: 1, attemptsCount: 1, attemptsNumber: 1 },
      { id: 2, attemptsCount: 1, attemptsNumber: 1 },
    ]);
    expect(planAttemptsInfo(rows, [1])[0]?.attemptsCount).toBe(1);
  });

  test('a null invite token counts every token', () => {
    const rows = [attempt(1), attempt(2, { inviteToken: 'b' })];
    expect(planAttemptsInfo(rows, [1])).toEqual([{ id: 1, attemptsCount: 2, attemptsNumber: 1 }]);
  });

  test('the partner or the email identifies the attempts', () => {
    const rows = [
      attempt(1, { partnerId: null, email: 'a@example.com' }),
      attempt(2, { partnerId: 10, email: null }),
      attempt(3, { partnerId: null, email: 'a@example.com' }),
    ];
    expect(planAttemptsInfo(rows, [1])[0]?.attemptsCount).toBe(2);
    expect(planAttemptsInfo(rows, [2])[0]?.attemptsCount).toBe(1);
  });

  test('two empty identities never match, as SQL NULL does', () => {
    const rows = [
      attempt(1, { partnerId: null, email: null }),
      attempt(2, { partnerId: null, email: null }),
    ];
    expect(planAttemptsInfo(rows, [1])).toEqual([{ id: 1, attemptsCount: 0, attemptsNumber: 1 }]);
  });

  test('attempts of another survey do not count', () => {
    const rows = [attempt(1), attempt(2, { surveyId: 2 })];
    expect(planAttemptsInfo(rows, [1])[0]?.attemptsCount).toBe(1);
  });
});
